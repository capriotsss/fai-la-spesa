import { auth, db } from "./firebase-config.js";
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
  onAuthStateChanged,
  EmailAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  reauthenticateWithRedirect
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  writeBatch,
  arrayRemove,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export function watchAuth(callback) {
  return onAuthStateChanged(auth, callback);
}

export async function loginWithGoogle() {
  try {
    await signInWithPopup(auth, googleProvider);
  } catch (err) {
    if (
      err?.code === "auth/popup-blocked" ||
      err?.code === "auth/operation-not-supported-in-this-environment"
    ) {
      await signInWithRedirect(auth, googleProvider);
      return;
    }
    throw err;
  }
}

export async function completeGoogleRedirect() {
  await getRedirectResult(auth);

  const user = auth.currentUser;
  if (!user || sessionStorage.getItem("reauthForDelete") !== "1") return null;

  // Siamo tornati dal login Google fatto per confermare l'eliminazione
  sessionStorage.removeItem("reauthForDelete");

  const userSnap = await getDoc(doc(db, "users", user.uid));
  const familyId = userSnap.exists() ? userSnap.data().familyId : null;

  await deleteAccount(user, familyId, "", { skipReauth: true });
  return "deleted";
}

export async function loginEmail(email, password) {
  await signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function registerEmail(email, password, displayName) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const cleanName = String(displayName || "").trim();
  if (cleanName) {
    await updateProfile(cred.user, { displayName: cleanName });
  }
  return cred.user;
}

export async function resetPassword(email) {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function logoutUser() {
  await signOut(auth);
}

export async function ensureUserProfile(user, preferredName = "") {
  const userRef = doc(db, "users", user.uid);
  const snap = await getDoc(userRef);

  if (snap.exists()) {
    const data = snap.data();
    if (preferredName && preferredName.trim() && data.displayName !== preferredName.trim()) {
      await updateDoc(userRef, {
        displayName: preferredName.trim(),
        updatedAt: serverTimestamp()
      });
      return { id: snap.id, ...data, displayName: preferredName.trim() };
    }
    return { id: snap.id, ...data };
  }

  const fallbackName =
    String(preferredName || "").trim() ||
    user.displayName ||
    (user.email ? user.email.split("@")[0] : "Utente");

  const profileData = {
    displayName: fallbackName,
    email: user.email || "",
    familyId: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  await setDoc(userRef, profileData);
  return { id: user.uid, ...profileData };
}

export async function updateDisplayName(uid, newName) {
  const clean = String(newName || "").trim();
  if (!clean) throw new Error("Inserisci un nome valido.");

  await updateDoc(doc(db, "users", uid), {
    displayName: clean,
    updatedAt: serverTimestamp()
  });

  if (auth.currentUser) {
    await updateProfile(auth.currentUser, { displayName: clean }).catch(() => {});
  }
}

export async function reauthenticateUser(user, password) {
  const providerId = user.providerData[0]?.providerId;

  if (providerId === "google.com") {
    await reauthenticateWithPopup(user, googleProvider);
    return;
  }

  if (providerId === "password") {
    if (!password) throw new Error("Inserisci la password per confermare.");
    const cred = EmailAuthProvider.credential(user.email, password);
    await reauthenticateWithCredential(user, cred);
    return;
  }

  throw new Error("Metodo di accesso non supportato per la riautenticazione.");
}

export async function deleteAccount(user, familyId, password = "") {
  if (!user) return;
  const uid = user.uid;

  // 1. Riconferma l'identità (popup Google o password)
  await reauthenticateUser(user, password);

  // 2. Pulizia dei dati mentre sei ancora autenticato
  const personalItemsSnap = await getDocs(collection(db, "users", uid, "items"));
  if (!personalItemsSnap.empty) {
    const batch = writeBatch(db);
    personalItemsSnap.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }

  if (familyId) {
    await updateDoc(doc(db, "families", familyId), {
      members: arrayRemove(uid),
      updatedAt: serverTimestamp()
    }).catch(() => {});
  }

  await deleteDoc(doc(db, "users", uid)).catch(() => {});

  // 3. Ultimo passo: eliminare l'account Auth
  await deleteUser(user);
}
