import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-analytics.js";

const firebaseConfig = {
  apiKey: "AIzaSyAlgiDv9VTTdXvffXl2bwBO8XPGCfpcMhc",
  authDomain: "ssss-a45ca.firebaseapp.com",
  projectId: "ssss-a45ca",
  storageBucket: "ssss-a45ca.firebasestorage.app",
  messagingSenderId: "786687750918",
  appId: "1:786687750918:web:d194a5d86ca7ca9e6a6487",
  measurementId: "G-V5Z038RB59",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const analytics = getAnalytics(app);

export { app, auth, db, analytics };
