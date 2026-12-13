import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

function isStandaloneOrMobile() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true ||
    /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)
  );
}

export function watchAuth(callback) {
  return onAuthStateChanged(auth, callback);
}

export async function loginWithGoogle() {
  if (isStandaloneOrMobile()) {
    return signInWithRedirect(auth, googleProvider);
  }
  return signInWithPopup(auth, googleProvider);
}

export async function completeGoogleRedirect() {
  return getRedirectResult(auth);
}

export async function loginEmail(email, password) {
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function registerEmail(email, password) {
  return createUserWithEmailAndPassword(auth, email.trim(), password);
}

export async function resetPassword(email) {
  return sendPasswordResetEmail(auth, email.trim());
}

export async function logoutUser() {
  return signOut(auth);
}

export async function ensureUserProfile(user, preferredName = "") {
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);
  const cleanPreferred = preferredName.trim();

  if (!snap.exists()) {
    const profile = {
      email: user.email || "",
      displayName: cleanPreferred || user.displayName || user.email?.split("@")[0] || "Membro",
      familyId: null,
      createdAt: serverTimestamp()
    };
    await setDoc(ref, profile);
    return profile;
  }

  const existing = snap.data();
  if (cleanPreferred && existing.displayName !== cleanPreferred) {
    await updateDoc(ref, { displayName: cleanPreferred });
    return { ...existing, displayName: cleanPreferred };
  }
  return existing;
}

export async function updateDisplayName(uid, displayName) {
  const clean = displayName.trim();
  if (!clean) return;
  await updateDoc(doc(db, "users", uid), { displayName: clean });
}