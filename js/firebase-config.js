import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

// Sostituisci i valori con quelli del tuo progetto Firebase (Console -> Impostazioni progetto).
export const firebaseConfig = {
  apiKey: "AIzaSyAsS-pLL6t6yt3TrB3peDxA7ntMlkWpw14",
  authDomain: "fai-la-spesa-0.firebaseapp.com",
  projectId: "fai-la-spesa-0",
  storageBucket: "fai-la-spesa-0.firebasestorage.app",
  messagingSenderId: "167882191198",
  appId: "1:167882191198:web:2cd618ddda1f49c8731fcf"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);