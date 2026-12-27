"""Decide whether a listing is the same kind of work as the resume.

A title is accepted on its own only when it names the field. A title such as
"Research Scientist" is used in many fields, so it also needs evidence from the
description, the source's category, or the company. With no evidence the answer
is "unknown", never a guess.
"""

import re

_I = re.I

FIELDS = {
    "life": {
        "resume": r"biotech\w*|biolog\w*|microbiolog\w*|life sciences?|biochem\w*|genetics|\bpcr\b|bioinformatic\w*",
        "title": r"\b(?:bio(?:tech|log|chem|process|pharma|informat|medic|scien|analy|similar|assay|statist)\w*|mikrobiolog\w*|microb\w*|molecular|genom\w*|genetic\w*|"
                 r"immuno\w*|cell (?:culture|biology|therapy|line)\w*|histolog\w*|histotech\w*|cytometr\w*|cytolog\w*|toxicolog\w*|virolog\w*|vaccine\w*|"
                 r"laborat\w*|laborant\w*|lab (?:associate|assistant|assitant|technician|technologist|scientist|analyst|intern|trainee)|"
                 r"clinical (?:research|trial|data|laborat\w*|scientist)\w*|pharmacovigilance|pharmacolog\w*|drug safety|life sciences?|"
                 r"regulatory affairs|food regulatory|drug regulatory|qc reagent|scientific affairs|assay|pcr)\b",
        "maybe": r"\b(?:scientist\w*|scientific|research\w*|lab|labs|technician|technologist|quality|qa|qc|validation|regulatory|r&d|r＆d|"
                 r"production|manufacturing|process development|formulation)\b",
        "evidence": r"biotech\w*|biolog\w*|microb\w*|biochem\w*|life scien\w*|molecular|genom\w*|\bpcr\b|pharma\w*|therapeutic\w*|vaccine\w*|"
                    r"cell culture|\bassays?\b|laborator\w*|clinical trial\w*|diagnostic\w*|\bgmp\b|medical device\w*|biopharma\w*",
        "not": r"semiconductor\w*|quantum|generative|\bai\b|a\.i\.|machine learning|deep learning|neural|robot\w*|audio|speech|world models|"
               r"equity|credit|invest\w*|energy|infrastructure|capital markets?|market research|consumer research|user research|people research|"
               r"econom\w*|financ\w*|software|hardware|autonom\w*|simulation|cyber\w*|security|language model\w*|llm|reinforcement|finetuning|tokens|"
               r"computer use|electronic\w*|optic\w*|photonic\w*|audit\w*|tax|legal|materials testing|construction|concrete|asphalt|civil|"
               r"dietit\w*|veterinar\w*|dental|pharmacist|pharmacy technician|labor relations|labor law|environmental services|cook|chef|"
               r"product support|technical support|equipment support|installation|field service|talent|recruit\w*|concierge|medical writer|"
               r"data cent(?:er|re)|mechanical|electrical|automotive",
        "queries": ["laborat", "biolog", "microb", "biotech", "clinical research", "regulatory affairs", "scientist", "research a", "quality control"],
    },
    "software": {
        "resume": r"software|developer|javascript|typescript|\breact\b|computer science|full[- ]stack|backend|frontend|\bjava\b|devops",
        "title": r"\b(?:software|developer|entwickler\w*|développeur\w*|desarrollador\w*|desenvolvedor\w*|frontend|front[- ]end|backend|back[- ]end|full[- ]?stack|programmer|devops|react(?:\.js)?|javascript|web engineer|mobile engineer|sre)\b",
        "maybe": r"\b(?:engineer|qa|platform|data|cloud|technical|intern)\b",
        "evidence": r"software|javascript|typescript|python|\bjava\b|\breact\b|\bgit\b|\bapis?\b|kubernetes",
        "not": r"business developer|land developer|property|curriculum developer|mechanical|civil|electrical|sales engineer|manufactur\w*",
        "queries": ["software", "developer", "frontend", "backend", "full stack", "programmer"],
    },
    "finance": {
        "resume": r"accounting|accountant|finance|financial|banking|commerce|bookkeep\w*|taxation|\btally\b",
        "title": r"\b(?:financ\w*|account(?:ant|ants|ing|s payable|s receivable|s executive|s assistant|s officer)|accounts|bookkeep\w*|banking|audit\w*|tax\w*|treasury|payroll|buchhalt\w*|comptab\w*|contab\w*|credit analyst|cfo)\b",
        "maybe": r"\b(?:analyst|associate|controller|billing|risk)\b",
        "evidence": r"accounting|financial|ledger|reconcil\w*|invoice\w*|audit\w*|bank\w*",
        "not": r"account (?:executive|manager)|software|key account",
        "queries": ["account", "financ", "audit", "tax", "payroll", "bank"],
    },
    "sales": {
        "resume": r"\bsales\b|marketing|business development|account executive",
        "title": r"\b(?:sales|marketing|commercial|account executive|account manager|business development|vertrieb\w*|ventas|vendas|brand|seo)\b",
        "maybe": r"\b(?:growth|partnerships?|customer|retail)\b",
        "evidence": r"\bsales\b|marketing|\bcrm\b|quota|campaign\w*",
        "not": r"sales tax|salesforce developer",
        "queries": ["sales", "marketing", "business development", "account"],
    },
    "health": {
        "resume": r"\bnurs(?:e|ing)\b|\bpharmacist\b|\bpharmacy\b|\bmbbs\b|physiotherap\w*|\bmedicine\b|patient care|caregiver",
        "title": r"\b(?:nurs\w*|pharmac(?:ist|y)\w*|physician|doctor|physiotherap\w*|therapist|caregiver|care assistant|healthcare assistant|medical (?:assistant|officer)|paramedic|midwife|pfleg\w*|infirmi\w*|enferme\w*)\b",
        "maybe": r"\b(?:clinical|medical|health|patient|hospital)\b",
        "evidence": r"patient\w*|hospital|\bnurs\w*|clinic\w*|pharmac\w*",
        "not": r"\bsales\b|software|marketing",
        "queries": ["nurs", "pharmac", "care assistant", "clinical", "patient"],
    },
    "engineering": {
        "resume": r"mechanical engineer\w*|civil engineer\w*|electrical engineer\w*|chemical engineer\w*|autocad|solidworks",
        "title": r"\b(?:(?:mechanical|civil|electrical|chemical|structural|process|manufacturing|production|site|maintenance|design|field|project) (?:engineer\w*|technician\w*)|ingenieur\w*|ingénieur\w*|ingenier\w*|engenheir\w*)\b",
        "maybe": r"\bengineer\w*\b",
        "evidence": r"mechanical|civil|electrical|autocad|solidworks|\bplc\b|construction|\bhvac\b",
        "not": r"software|machine learning|sales|data engineer|devops",
        "queries": ["mechanical", "civil", "electrical", "process engineer", "engineer"],
    },
    "teaching": {
        "resume": r"\bteacher\b|teaching (?:certificate|licen[cs]e)|\bb\.?ed\b|classroom",
        "title": r"\b(?:teacher|teaching|tutor|lecturer|instructor|educator|lehrer\w*|professeur\w*|profesor\w*)\b",
        "maybe": r"\b(?:education|academic|school)\b",
        "evidence": r"classroom|curriculum|pupils|school",
        "not": r"\bsales\b|software",
        "queries": ["teacher", "tutor", "instructor", "education"],
    },
}
FIELDS.update({
    "hospitality": {
        "resume": r"\bchef\b|\bcook\b|kitchen|barista|waiter|waitress|hotel management|hospitality|housekeep\w*",
        "title": r"\b(?:chef|cook|kitchen|barista|bartender|waiter|waitress|housekeep\w*|hotel|restaurant|catering|food service|front office|cocinero|koch|köchin|cuisinier\w*)\b",
        "maybe": r"\b(?:guest|host|hostess|service crew|steward)\b",
        "evidence": r"kitchen|restaurant|hotel|guests?|menu",
        "not": r"software|engineer|analyst|sales|leader|chef d|chef de (?:projet|réserve|la)|automation",
        "queries": ["chef", "cook", "kitchen", "hotel", "restaurant", "housekeep"],
    },
    "office": {
        "resume": r"human resources|recruit\w*|office administrat\w*|administrative|receptionist|data entry|secretar\w*",
        "title": r"\b(?:human resources|hr|recruit\w*|talent acquisition|people operations|administrat(?:or|ive)|receptionist|secretar\w*|office (?:assistant|manager|coordinator)|data entry|clerk|personal\w*)\b",
        "maybe": r"\b(?:coordinator|assistant|executive assistant)\b",
        "evidence": r"administrative|scheduling|recruit\w*|onboarding|filing",
        "not": r"software|database administrator|system administrator|network|personal trainer|laborat\w*",
        "queries": ["human resources", "recruit", "administrat", "receptionist", "office", "clerk"],
    },
    "logistics": {
        "resume": r"logistics|warehouse|supply chain|forklift|\bdriver\b|dispatch\w*",
        "title": r"\b(?:logisti\w*|warehouse|supply chain|forklift|driver|dispatch\w*|courier|inventory|shipping|lager\w*|freight)\b",
        "maybe": r"\b(?:operations|planner|fulfil\w*)\b",
        "evidence": r"warehouse|shipment\w*|inventory|logistics",
        "not": r"software|driver developer|sales",
        "queries": ["logisti", "warehouse", "supply chain", "driver", "inventory"],
    },
    "design": {
        "resume": r"graphic design\w*|ux design\w*|ui/ux|\bfigma\b|illustrator|product design\w*",
        "title": r"\b(?:graphic|ux|ui|visual|product|web|motion|brand|interaction) (?:design\w*)\b|\b(?:illustrator|art director|ui/ux)\b",
        "maybe": r"\b(?:designer|creative)\b",
        "evidence": r"figma|photoshop|illustrator|prototyp\w*|typography",
        "not": r"mechanical|electrical|circuit|asic|chip",
        "queries": ["designer", "ux", "graphic", "creative"],
    },
})
LABEL = {"hospitality": "hospitality", "office": "office and people", "logistics": "logistics", "design": "design",
         "life": "life science", "software": "software", "finance": "finance and accounting", "sales": "sales and marketing",
         "health": "healthcare", "engineering": "engineering", "teaching": "teaching"}
SALES = re.compile(r"\b(?:sales|account executive|account manager|commercial|business development|vertrieb\w*|key account\w*|pharmaberater\w*|pharmareferent\w*|visitador\w*|außendienst\w*|procurement|buyer|marketing|reps?|representatives?|représentant\w*|representante\w*)\b", _I)
SENIOR = re.compile(r"\b(?:senior|sr\.?|snr|lead|leader|principal|head|manager|mgr|director|staff|principle|vice president|vp|avp|architect|supervisor|chief|"
                    r"postdoc\w*|post-doc\w*|leiter\w*|responsable|gerente|líder|sênior|expert|sme)\b", _I)
LEVEL = re.compile(r"\b(?:ii|iii|iv|v|vi|[2-5])\s*$|\b(?:ii|iii|iv|vi)\b|\blevel\s*[2-9]\b", _I)
JUNIOR = re.compile(r"\b(?:junior|jr|intern|interns|internship|trainee|fresher|freshers|graduate|entry|working student|werkstudent\w*|praktik\w*|"
                    r"stage|stagiaire|estágio|estagi\w*|apprentice\w*|associate i|assistant|assistant i)\b", _I)
NAME_EVIDENCE = re.compile(r"pharma|therapeutic|biotech|bioscien|biolog|genom|laborator|life scien|diagnostic|vaccine|biomed|clinical", _I)
_RX = {name: {part: re.compile(value, _I) for part, value in rules.items() if part != "queries"} for name, rules in FIELDS.items()}


# Words found in every kind of job title. Sharing one of these is not a match.
COMMON = set("""senior junior manager assistant associate intern remote team lead analyst planning management project program business
data service services support operations specialist coordinator officer executive engineer technical customer global general product
quality development training safety head director time full part work working experience skills""".split())


def resume_field(resume_text: str) -> str:
    """The field the resume names most often. The earlier field wins a tie."""
    counts = {name: len(set(m.group(0).lower() for m in rx["resume"].finditer(resume_text or ""))) for name, rx in _RX.items()}
    best = max(counts, key=counts.get)
    if not counts[best]:
        return "software" if re.search(r"\bpython\b", resume_text or "", _I) else ""
    return best


def required_years(text: str):
    """The lowest number of years a listing asks for, or None when it does not say."""
    text = text or ""
    if re.search(r"\bfreshers?\b|\bno (?:prior )?experience (?:is )?(?:required|needed|necessary)\b", text, _I):
        return 0
    found = []
    unit = r"\s*(?:\(\w+\)\s*)?(?:years?|yrs?)\b"
    spans = []
    for m in re.finditer(r"\b(\d{1,2})\s*(?:-|–|to)\s*(\d{1,2})\s*\+?" + unit, text, _I):
        spans.append(m.span())
        low, high = int(m.group(1)), int(m.group(2))
        # "1-3 years" is not an entry role for a student, even though the range starts at 1.
        found.append(2 if low == 1 and high >= 3 else low)
    for m in re.finditer(r"\b(\d{1,2})\s*\+?" + unit, text, _I):
        if any(a <= m.start() < b for a, b in spans):
            continue
        near = text[max(0, m.start() - 45):m.end() + 60]
        # "For over 25 years we have" is about the company, not the person.
        if int(m.group(1)) <= 15 and re.search(r"experience|minimum|at least|required", near, _I):
            found.append(int(m.group(1)))
    return max(found) if found else None


def is_early_career(resume_text: str) -> bool:
    text = resume_text or ""
    if re.search(r"\b(?:student|undergraduate|fresher|pursuing)\b", text, _I):
        return True
    degree = re.search(r"\b(?:bsc|b\.sc|bachelor\w*|b\.?tech|b\.?com|graduate)\b", text, _I)
    return bool(degree) and not (required_years(text) or 0) >= 2 and not re.search(r"\b(?:senior|manager|lead)\b", text, _I)


def role_fit(field: str, job: dict, resume_words=()) -> tuple:
    """("yes" | "no" | "unknown", reason)"""
    title = job.get("title") or ""
    if not field:
        words = set(re.findall(r"[^\W\d_]{4,}", title.lower())) - COMMON
        shared = sorted(words & set(resume_words))
        return ("yes", "The job title and your resume both say " + ", ".join(shared[:3]) + ".") if shared else ("no", "")
    rx = _RX[field]
    if field != "sales" and SALES.search(title):
        return "no", ""
    if rx["not"].search(title):
        return "no", ""
    if rx["title"].search(title):
        return "yes", f"The job title is {LABEL[field]} work, the same field as your resume."
    if not rx["maybe"].search(title):
        return "no", ""
    terms = sorted({m.group(0).lower() for m in rx["evidence"].finditer(job.get("description") or "")})
    if len(terms) >= 2:
        return "yes", "The listing describes " + LABEL[field] + " work (" + ", ".join(terms[:3]) + ")."
    if rx["evidence"].search(job.get("sector") or ""):
        return "yes", f"The source files this job under {job['sector'][:60]}."
    about = job.get("company_about") or ""
    if rx["evidence"].search(about):
        return "yes", f"The source describes the company as “{about[:90]}”."
    if field == "life" and NAME_EVIDENCE.search(job.get("company_name") or ""):
        return "yes", "The company name points to life science. The listing itself does not state the field."
    return ("no", "") if (job.get("description") or about) else ("unknown", "")
