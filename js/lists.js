import { db } from "./firebase-config.js";
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  writeBatch
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

function getItemsCollectionRef(scope, uid, familyId) {
  if (scope === "family") {
    if (!familyId) throw new Error("Nessuna famiglia collegata.");
    return collection(db, "families", familyId, "items");
  }
  return collection(db, "users", uid, "items");
}

function getItemDocRef(scope, uid, familyId, itemId) {
  if (scope === "family") {
    if (!familyId) throw new Error("Nessuna famiglia collegata.");
    return doc(db, "families", familyId, "items", itemId);
  }
  return doc(db, "users", uid, "items", itemId);
}

function normalizePositiveInt(raw) {
  const parsed = parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 1 ? Math.min(999, parsed) : 1;
}

function normalizeMeasure(raw) {
  const str = String(raw ?? "").trim().replace(",", ".");
  if (!str) return "";
  const num = parseFloat(str);
  if (!Number.isFinite(num) || num <= 0) return "";
  return String(num);
}

export function subscribeItems(scope, uid, familyId, onItems, onError) {
  const colRef = getItemsCollectionRef(scope, uid, familyId);
  const q = query(colRef, orderBy("createdAt", "desc"));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      onItems(items);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export async function addListItem(scope, uid, familyId, displayName, payload) {
  const name = String(payload?.name || "").trim();
  if (!name) throw new Error("Inserisci il nome del prodotto.");

  const count = normalizePositiveInt(payload?.count);
  const weight = normalizeMeasure(payload?.weight);
  const weightUnit = weight ? String(payload?.weightUnit || "g").trim() : "";
  const volume = normalizeMeasure(payload?.volume);
  const volumeUnit = volume ? String(payload?.volumeUnit || "L").trim() : "";

  const colRef = getItemsCollectionRef(scope, uid, familyId);
  await addDoc(colRef, {
    name,
    count,
    weight,
    weightUnit,
    volume,
    volumeUnit,
    checked: false,
    addedBy: scope === "family" ? (displayName || "Membro") : "",
    addedByUid: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
}

export async function updateListItem(scope, uid, familyId, itemId, payload) {
  const name = String(payload?.name || "").trim();
  if (!name) throw new Error("Inserisci il nome del prodotto.");

  const count = normalizePositiveInt(payload?.count);
  const weight = normalizeMeasure(payload?.weight);
  const weightUnit = weight ? String(payload?.weightUnit || "g").trim() : "";
  const volume = normalizeMeasure(payload?.volume);
  const volumeUnit = volume ? String(payload?.volumeUnit || "L").trim() : "";

  const ref = getItemDocRef(scope, uid, familyId, itemId);
  await updateDoc(ref, {
    name,
    count,
    weight,
    weightUnit,
    volume,
    volumeUnit,
    updatedAt: serverTimestamp()
  });
}

export async function toggleListItem(scope, uid, familyId, itemId, nextChecked) {
  const ref = getItemDocRef(scope, uid, familyId, itemId);
  await updateDoc(ref, {
    checked: Boolean(nextChecked),
    updatedAt: serverTimestamp()
  });
}

export async function deleteListItem(scope, uid, familyId, itemId) {
  const ref = getItemDocRef(scope, uid, familyId, itemId);
  await deleteDoc(ref);
}

export async function clearCheckedItems(scope, uid, familyId, checkedItems) {
  if (!Array.isArray(checkedItems) || checkedItems.length === 0) return;
  const batch = writeBatch(db);
  checkedItems.forEach((item) => {
    const ref = getItemDocRef(scope, uid, familyId, item.id);
    batch.delete(ref);
  });
  await batch.commit();
}