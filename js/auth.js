import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  signOut,
  deleteUser,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
import { auth, db } from "./firebase-config.js";
import { leaveFamily } from "./family.js";

const googleProvider = new GoogleAuthProvider();

export const watchAuth = (callback) => onAuthStateChanged(auth, callback);

export async function loginWithGoogle() {
  const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  if (isMobile || isStandalone) {
    return signInWithRedirect(auth, googleProvider);
  }
  return signInWithPopup(auth, googleProvider);
}

export const completeGoogleRedirect = () => getRedirectResult(auth);
export const loginEmail = (email, password) => signInWithEmailAndPassword(auth, email.trim(), password);

export async function registerEmail(email, password, displayName) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const cleanName = (displayName || "").trim();
  if (cleanName) {
    await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
  }
  return cred;
}

export function resetPassword(email) {
  auth.languageCode = "it";
  return sendPasswordResetEmail(auth, email.trim());
}

export const logoutUser = () => signOut(auth);

export async function ensureUserProfile(user, preferredName = "") {
  const userRef = doc(db, "users", user.uid);
  const snap = await getDoc(userRef);

  const cleanPreferred = (preferredName || "").trim();
  if (cleanPreferred && user.displayName !== cleanPreferred) {
    await updateProfile(user, { displayName: cleanPreferred }).catch(() => {});
  }

  const fallbackName =
    cleanPreferred || user.displayName || user.email?.split("@")[0] || "Membro famiglia";

  if (!snap.exists()) {
    const profile = {
      displayName: fallbackName,
      email: user.email || "",
      familyId: null,
      createdAt: serverTimestamp()
    };
    await setDoc(userRef, profile);
    return { id: user.uid, ...profile };
  }

  const existing = snap.data();
  if (cleanPreferred && existing.displayName !== cleanPreferred) {
    await updateDoc(userRef, { displayName: cleanPreferred });
    existing.displayName = cleanPreferred;
  }

  return { id: snap.id, ...existing };
}

export async function updateDisplayName(uid, displayName) {
  const clean = displayName.trim();
  if (!clean) throw new Error("Inserisci un nome valido.");
  await updateDoc(doc(db, "users", uid), { displayName: clean });
  if (auth.currentUser) {
    await updateProfile(auth.currentUser, { displayName: clean }).catch(() => {});
  }
}

export async function deleteAccount(user, familyId) {
  if (!user) throw new Error("Utente non autenticato.");
  if (familyId) {
    await leaveFamily(familyId, user.uid).catch(() => {});
  }
  await deleteDoc(doc(db, "users", user.uid)).catch(() => {});
  await deleteUser(user);
}