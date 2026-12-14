import { db } from "./firebase-config.js";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  limit,
  addDoc,
  updateDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

function generateInviteCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(4);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 4; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `CASA-${suffix}`;
}

async function generateUniqueInviteCode() {
  for (let attempt = 0; attempt < 4; attempt++) {
    const candidate = generateInviteCode();
    const q = query(collection(db, "families"), where("inviteCode", "==", candidate), limit(1));
    const snap = await getDocs(q);
    if (snap.empty) return candidate;
  }
  throw new Error("Impossibile generare un codice invito univoco. Riprova.");
}

export async function createFamilyGroup(uid, displayName) {
  const inviteCode = await generateUniqueInviteCode();
  const familyRef = await addDoc(collection(db, "families"), {
    name: `Famiglia di ${displayName || "Casa"}`,
    inviteCode,
    members: [uid],
    createdBy: uid,
    createdAt: serverTimestamp()
  });

  await updateDoc(doc(db, "users", uid), {
    familyId: familyRef.id,
    updatedAt: serverTimestamp()
  });

  return { id: familyRef.id, inviteCode };
}

export async function joinFamilyByCode(uid, rawCode) {
  const code = String(rawCode || "").trim().toUpperCase();
  if (!code) throw new Error("Inserisci un codice invito.");

  const q = query(collection(db, "families"), where("inviteCode", "==", code), limit(1));
  const snap = await getDocs(q);
  if (snap.empty) {
    throw new Error("Codice invito non valido o inesistente.");
  }

  const famDoc = snap.docs[0];
  const data = famDoc.data();
  const members = Array.isArray(data.members) ? data.members : [];
  if (!members.includes(uid)) {
    await updateDoc(doc(db, "families", famDoc.id), {
      members: [...members, uid],
      updatedAt: serverTimestamp()
    });
  }

  await updateDoc(doc(db, "users", uid), {
    familyId: famDoc.id,
    updatedAt: serverTimestamp()
  });

  return { id: famDoc.id, ...data };
}

export async function getFamily(familyId) {
  if (!familyId) return null;
  const snap = await getDoc(doc(db, "families", familyId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function regenerateInviteCode(familyId) {
  const nextCode = await generateUniqueInviteCode();
  await updateDoc(doc(db, "families", familyId), {
    inviteCode: nextCode,
    updatedAt: serverTimestamp()
  });
  return nextCode;
}
