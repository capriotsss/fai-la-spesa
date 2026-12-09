import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  query,
  where,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { db } from "./auth.js";

function generateCode() {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `CASA-${num}`;
}

export async function createFamilyGroup(uid, ownerName) {
  const inviteCode = generateCode();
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

  const q = query(collection(db, "families"), where("inviteCode", "==", code));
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
  const inviteCode = generateCode();
  await updateDoc(doc(db, "families", familyId), { inviteCode });
  return inviteCode;
}