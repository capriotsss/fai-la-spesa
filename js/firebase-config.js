import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "INSERISCI_LA_TUA_API_KEY",
  authDomain: "INSERISCI_IL_TUO_AUTH_DOMAIN",
  projectId: "INSERISCI_IL_TUO_PROJECT_ID",
  storageBucket: "INSERISCI_IL_TUO_STORAGE_BUCKET",
  messagingSenderId: "INSERISCI_IL_TUO_SENDER_ID",
  appId: "INSERISCI_IL_TUO_APP_ID"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);