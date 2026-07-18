# 🌊 Roleflow

> Your AI-powered career companion — smarter job hunts, tailored resumes, and dream job roadmaps.

Roleflow is a full-stack AI web application that helps job seekers navigate their careers with the help of AI. Upload your resume, find matching jobs, practice interviews, understand rejections, and build a roadmap to your dream job — all in one place.

---

## ✨ Features

- **📄 Smart Resume Upload** — PDF parsing with instant AI analysis
- **🎯 Job Matching** — AI matches your resume to real open positions
- **🎤 Voice Interview Practice** — Practice answering with voice recording + AI feedback
- **🔍 Rejection Autopsy** — Understand why you got rejected and how to fix it
- **🚀 Dream Job Roadmap** — Get a personalized 6-month plan to your dream role
- **🔐 Secure Authentication** — Google Sign-In + Email/Password via Firebase
- **☁️ Cloud Storage** — Your resumes and history saved securely in Firestore
- **🌗 Dark/Light Mode** — Beautiful Ocean Breeze theme in both modes

---

## 🛠️ Tech Stack

**Frontend:**
- React 18 + Vite
- Tailwind CSS
- React Router
- Firebase Auth
- Web Speech API (voice)

**Backend:**
- FastAPI (Python)
- Groq AI (Llama 3.3 70B)
- Firebase Firestore (REST API)
- pdfplumber (PDF parsing)
- Arbeitnow API (real job listings)

---

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- Python 3.10+
- Groq API key (free at [console.groq.com](https://console.groq.com))
- Firebase project with Firestore & Authentication enabled

### Backend Setup

```bash
cd backend
python -m venv venv
venv\Scripts\activate    # Windows
source venv/bin/activate # Mac/Linux

pip install -r requirements.txt

# Add your keys to .env
# GROQ_API_KEY=your_groq_key_here
# Also add firebase-key.json (from Firebase Service Account)

python -m uvicorn main:app --reload
```

### Frontend Setup

```bash
cd frontend
npm install

# Add your Firebase config to src/firebase.js

npm run dev
```

Then open `http://localhost:5173` in your browser!

---

## 📁 Project Structure
roleflow/
├── backend/
│   ├── main.py              # FastAPI app with all endpoints
│   ├── .env                 # API keys (gitignored)
│   └── firebase-key.json    # Firebase admin key (gitignored)
│
└── frontend/
├── src/
│   ├── pages/           # Home, Upload, Dashboard, JobMatches, etc.
│   ├── components/      # Navbar, Footer
│   ├── context/         # ThemeContext, AuthContext
│   ├── firebase.js      # Firebase client config
│   └── userId.js        # User ID helper
└── package.json
---

## 🎨 Design

Roleflow uses the **Ocean Breeze** color palette — inspired by professional platforms like LinkedIn and Duolingo. Fresh blues and cyans convey trust and clarity, while smooth entrance animations make the experience feel alive.

---

## 🔐 Security

- API keys stored in `.env` files (gitignored)
- Firebase service account keys never committed
- User authentication via Firebase (industry standard)
- HTTPS-ready backend

---

## 🌟 Roadmap

- [ ] Deploy to Vercel + Railway
- [ ] Add resume tailoring per job
- [ ] LinkedIn integration
- [ ] Cover letter generator
- [ ] Salary negotiation coach

---

## 👤 Author

Built with 💜 by **Prapti Patel**  
GitHub: [@prapti-patel70](https://github.com/prapti-patel70)

---

