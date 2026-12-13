import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
import { db } from "./firebase-config.js";

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomCodeString(length = 8) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += CODE_CHARS[bytes[i] % CODE_CHARS.length];
  }
  return `CASA-${out}`;
}

async function generateUniqueCode() {
  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate = randomCodeString(8);
    const q = query(collection(db, "families"), where("inviteCode", "==", candidate), limit(1));
    const snap = await getDocs(q);
    if (snap.empty) return candidate;
  }
  throw new Error("Impossibile generare un codice invito univoco. Riprova.");
}

export async function createFamilyGroup(uid, ownerName) {
  const inviteCode = await generateUniqueCode();
  const familyRef = doc(collection(db, "families"));
  await setDoc(familyRef, {
    name: "Famiglia",
    inviteCode,
    members: [uid],
    createdBy: uid,
    createdAt: serverTimestamp()
  });
  await updateDoc(doc(db, "users", uid), {
    familyId: familyRef.id,
    displayName: ownerName || "Membro"
  });
  return { id: familyRef.id, inviteCode };
}

export async function joinFamilyByCode(uid, rawCode) {
  const code = rawCode.trim().toUpperCase();
  if (!code) throw new Error("Inserisci un codice invito.");

  const q = query(collection(db, "families"), where("inviteCode", "==", code), limit(1));
  const snap = await getDocs(q);
  if (snap.empty) throw new Error("Codice invito non valido o scaduto.");

  const familyDoc = snap.docs[0];
  const data = familyDoc.data();
  const members = Array.isArray(data.members) ? data.members : [];
  if (!members.includes(uid)) {
    await updateDoc(familyDoc.ref, { members: [...members, uid] });
  }
  await updateDoc(doc(db, "users", uid), { familyId: familyDoc.id });
  return { id: familyDoc.id, ...data };
}

export async function getFamily(familyId) {
  if (!familyId) return null;
  const snap = await getDoc(doc(db, "families", familyId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function regenerateInviteCode(familyId) {
  const inviteCode = await generateUniqueCode();
  await updateDoc(doc(db, "families", familyId), { inviteCode });
  return inviteCode;
}

export async function leaveFamily(familyId, uid) {
  if (!familyId || !uid) return;
  const ref = doc(db, "families", familyId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;

  const members = Array.isArray(snap.data().members) ? snap.data().members : [];
  const remaining = members.filter((m) => m !== uid);
  if (remaining.length === 0) {
    await deleteDoc(ref);
  } else {
    await updateDoc(ref, { members: remaining });
  }
}