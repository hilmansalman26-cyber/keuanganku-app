import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAnalytics, isSupported } from "firebase/analytics";

const firebaseConfig = {
  apiKey:
    import.meta.env.VITE_FIREBASE_API_KEY ||
    "AIzaSyDDBy7lJl_qYD7hFGn7AHzLz2qF2VQ_EMk",
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ||
    "keuanganku-8c9cf.firebaseapp.com",
  projectId:
    import.meta.env.VITE_FIREBASE_PROJECT_ID || "keuanganku-8c9cf",
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ||
    "keuanganku-8c9cf.firebasestorage.app",
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "311705094893",
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID ||
    "1:311705094893:web:a49e1cc33907cd6c9ddae4",
  measurementId:
    import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-0RYQDBBDBD",
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(app);

if (typeof window !== "undefined") {
  isSupported().then((yes) => {
    if (yes) {
      getAnalytics(app);
    }
  });
}