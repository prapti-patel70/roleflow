import { initializeApp } from "firebase/app"
import { getAuth, GoogleAuthProvider } from "firebase/auth"

const firebaseConfig = {
  apiKey: "AIzaSyDF5wtvT6DY-dAj_OQFLP5hvoLTfXlAtWw",
  authDomain: "ai-job-agent-b5325.firebaseapp.com",
  projectId: "ai-job-agent-b5325",
  storageBucket: "ai-job-agent-b5325.firebasestorage.app",
  messagingSenderId: "798135031971",
  appId: "1:798135031971:web:7bb873b97e5f8563c64716",
}

const app = initializeApp(firebaseConfig)
export const auth = getAuth(app)
export const googleProvider = new GoogleAuthProvider()