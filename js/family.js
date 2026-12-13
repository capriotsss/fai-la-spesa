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
  crypto.getRandomValues(bytes);
  const suffix = Array.from(bytes, (b) => chars[b % chars.length]).join("");
  return `CASA-${suffix}`;
}

export async function createFamilyGroup(uid, displayName) {
  const inviteCode = generateInviteCode();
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
  const nextCode = generateInviteCode();
  await updateDoc(doc(db, "families", familyId), {
    inviteCode: nextCode,
    updatedAt: serverTimestamp()
  });
  return nextCode;
}