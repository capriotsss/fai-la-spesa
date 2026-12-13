import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAsS-pLL6t6yt3TrB3peDxA7ntMlkWpw14",
  authDomain: "fai-la-spesa-0.firebaseapp.com",
  projectId: "fai-la-spesa-0",
  storageBucket: "fai-la-spesa-0.firebasestorage.app",
  messagingSenderId: "167882191198",
  appId: "1:167882191198:web:2cd618ddda1f49c8731fcf"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);