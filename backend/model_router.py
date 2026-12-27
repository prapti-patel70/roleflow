"""Pick a healthy free model from Groq or OpenRouter.

Keys stay on the server. A model is used only when its listed price is zero.
Failed models are skipped for a short time so the next request does not wait
on the same failure.
"""

import json
import os
import threading
import time

import requests

GROQ_MODELS_URL = "https://api.groq.com/openai/v1/models"
GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions"
OPENROUTER_MODELS_URL = "https://openrouter.ai/api/v1/models"
OPENROUTER_CHAT_URL = "https://openrouter.ai/api/v1/chat/completions"

REFRESH_SECONDS = 30 * 60
SKIP_SECONDS = 90
ATTEMPT_TIMEOUT = 8
MAX_ATTEMPTS = 6
# Attempts on one provider before the other provider gets a turn.
PER_PROVIDER_TURN = 2
# Longest one request spends trying models before local advice is used.
REQUEST_BUDGET_SECONDS = 75

_lock = threading.Lock()
_models = []
_refreshed_at = 0
_unhealthy_until = {}
_started = False


def _groq_keys():
    keys = []
    for name in ("GROQ_API_KEY", "GROQ_API_KEY_2"):
        value = os.getenv(name, "").strip()
        if value and value not in keys:
            keys.append(value)
    return keys


def _openrouter_key():
    return os.getenv("OPENROUTER_API_KEY", "").strip()


def _price_is_zero(value) -> bool:
    try:
        return float(value) == 0
    except (TypeError, ValueError):
        return False


def _text_model(model: dict) -> bool:
    architecture = model.get("architecture") or {}
    outputs = architecture.get("output_modalities") or ["text"]
    return "text" in outputs and "audio" not in outputs


def _discover_openrouter():
    found = []
    key = _openrouter_key()
    if not key:
        return found
    try:
        response = requests.get(OPENROUTER_MODELS_URL, timeout=8)
        response.raise_for_status()
        models = response.json().get("data") or []
    except Exception:
        return found
    for model in models:
        model_id = str(model.get("id") or "")
        pricing = model.get("pricing") or {}
        if not model_id.endswith(":free") and model_id != "openrouter/free":
            continue
        if not _price_is_zero(pricing.get("prompt")) or not _price_is_zero(pricing.get("completion")):
            continue
        if pricing.get("request") not in (None, "", "0", 0) and not _price_is_zero(pricing.get("request")):
            continue
        if not _text_model(model):
            continue
        found.append({
            "provider": "openrouter",
            "model": model_id,
            "key": key,
        })
    # Prefer the free router first, then named free models.
    found.sort(key=lambda item: (item["model"] != "openrouter/free", item["model"]))
    return found


def _discover_groq():
    found = []
    keys = _groq_keys()
    if not keys:
        return found
    try:
        response = requests.get(
            GROQ_MODELS_URL,
            headers={"Authorization": f"Bearer {keys[0]}"},
            timeout=8,
        )
        response.raise_for_status()
        models = response.json().get("data") or []
    except Exception:
        models = [{"id": os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")}]
    ids = []
    for model in models:
        model_id = str(model.get("id") or "")
        if not model_id or "whisper" in model_id or "guard" in model_id or "orpheus" in model_id:
            continue
        ids.append(model_id)
    preferred = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")
    # Stronger general models go before small or specialised ones such as allam-2-7b,
    # which returned weaker advice (stray markdown, words in another language).
    stronger = [preferred, "openai/gpt-oss-20b", "qwen/qwen3.8-27b"]
    ids = sorted(set(ids), key=lambda item: (stronger.index(item) if item in stronger else len(stronger), item))
    for key_index, key in enumerate(keys):
        for model_id in ids:
            found.append({
                "provider": "groq",
                "model": model_id,
                "key": key,
                "key_index": key_index,
            })
    return found


def refresh_models(force=False):
    global _models, _refreshed_at
    now = time.time()
    with _lock:
        if not force and _refreshed_at and now - _refreshed_at < REFRESH_SECONDS:
            return list(_models)
    discovered = _discover_groq() + _discover_openrouter()
    with _lock:
        _models = discovered
        _refreshed_at = time.time()
        return list(_models)


def start_background_refresh():
    global _started
    if _started:
        return
    _started = True

    def loop():
        while True:
            try:
                refresh_models(force=True)
            except Exception:
                pass
            time.sleep(REFRESH_SECONDS)

    thread = threading.Thread(target=loop, name="roleflow-model-refresh", daemon=True)
    thread.start()


def router_status():
    models = refresh_models()
    return {
        "free_models_ready": len(models),
        "groq_keys": len(_groq_keys()),
        "openrouter_key": bool(_openrouter_key()),
    }


def _mark_unhealthy(item):
    key = f"{item['provider']}:{item['model']}:{item.get('key_index', 0)}"
    _unhealthy_until[key] = time.time() + SKIP_SECONDS


def _healthy(item) -> bool:
    key = f"{item['provider']}:{item['model']}:{item.get('key_index', 0)}"
    return _unhealthy_until.get(key, 0) <= time.time()


def _parse_json(text: str):
    clean = (text or "").replace("```json", "").replace("```", "").strip()
    start, end = clean.find("{"), clean.rfind("}")
    if start != -1 and end > start:
        clean = clean[start:end + 1]
    try:
        parsed = json.loads(clean)
    except json.JSONDecodeError:
        return None
    return parsed if isinstance(parsed, dict) else None


def _call(item, prompt: str, max_tokens: int):
    """Return (content, finish_reason). Raises on HTTP errors."""
    if item["provider"] == "groq":
        url = GROQ_CHAT_URL
        headers = {"Authorization": f"Bearer {item['key']}", "Content-Type": "application/json"}
    else:
        url = OPENROUTER_CHAT_URL
        headers = {
            "Authorization": f"Bearer {item['key']}",
            "Content-Type": "application/json",
            "HTTP-Referer": "https://roleflow-kappa.vercel.app",
            "X-Title": "Roleflow",
        }
    payload = {
        "model": item["model"],
        "max_tokens": max_tokens,
        "messages": [{"role": "user", "content": prompt}],
    }
    if item["provider"] == "groq" and "gpt-oss" in item["model"]:
        # Keep reasoning short so the JSON answer is not cut off.
        payload["reasoning_effort"] = "low"
    response = requests.post(url, headers=headers, json=payload, timeout=ATTEMPT_TIMEOUT)
    if response.status_code == 429 or response.status_code >= 500:
        raise RuntimeError(f"{item['provider']} {response.status_code}")
    response.raise_for_status()
    data = response.json()
    if not data.get("choices"):
        # OpenRouter can answer 200 with an error body when the upstream model fails.
        raise RuntimeError(f"{item['provider']} returned no choices")
    choice = data["choices"][0]
    return (choice.get("message") or {}).get("content") or "", choice.get("finish_reason")


def _attempt_order(models):
    """Groq first, but give the other provider a turn after two tries on one provider.

    With Groq models listed first, a plain list used up every attempt on Groq,
    so a request where Groq kept failing never reached OpenRouter.
    """
    queues = {}
    for item in models:
        queues.setdefault(item["provider"], []).append(item)
    if len(queues) < 2:
        return list(models)
    order = []
    providers = list(queues)
    while any(queues[p] for p in providers):
        for provider in providers:
            for _ in range(PER_PROVIDER_TURN):
                if queues[provider]:
                    order.append(queues[provider].pop(0))
    return order


def ask_free_model(prompt: str, max_tokens: int = 1500, valid=None):
    """Return (parsed_json, provider) or (None, None).

    A failed call, a cut-off reply, unreadable JSON, or JSON in the wrong shape
    moves on to the next free model, including the other provider.
    """
    models = _attempt_order([item for item in refresh_models() if _healthy(item)])
    attempts = 0
    started = time.time()
    rejected_keys = set()
    for item in models:
        if attempts >= MAX_ATTEMPTS or time.time() - started > REQUEST_BUDGET_SECONDS:
            break
        key_id = (item["provider"], item.get("key_index", 0))
        if key_id in rejected_keys:
            continue
        attempts += 1
        try:
            reply = _call(item, prompt, max_tokens)
            text, finish = reply if isinstance(reply, tuple) else (reply, None)
            parsed = _parse_json(text)
            if parsed and finish != "length" and (valid is None or valid(parsed)):
                return parsed, item["provider"]
            _mark_unhealthy(item)
        except requests.HTTPError as error:
            status = getattr(error.response, "status_code", None)
            if status in (401, 402, 403):
                # The key itself was rejected or has no credit. Other models on it will fail too.
                rejected_keys.add(key_id)
            _mark_unhealthy(item)
        except Exception:
            _mark_unhealthy(item)
    return None, None
