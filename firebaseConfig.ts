
import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyArh-V4v5RzDa4p3jEc9eY8nm141STgKUw",
  authDomain: "qubiinsurance73-30d82.firebaseapp.com",
  projectId: "qubiinsurance73-30d82",
  storageBucket: "qubiinsurance73-30d82.firebasestorage.app",
  messagingSenderId: "980665726530",
  appId: "1:980665726530:web:c0981586915b37d7c5dfdb",
  measurementId: "G-41QE2N6TT0"
};

// Singleton pattern to ensure only one app instance is created
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Correctly export services initialized with the singleton app instance
export const db = getFirestore(app);
export const auth = getAuth(app);

export default app;
