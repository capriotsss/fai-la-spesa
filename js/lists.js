import {
  collection,
  addDoc,
  doc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  writeBatch
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
import { db } from "./firebase-config.js";

function itemsCollectionRef(scope, uid, familyId) {
  if (scope === "family") {
    if (!familyId) return null;
    return collection(db, "families", familyId, "items");
  }
  return collection(db, "personalLists", uid, "items");
}

function parsePositiveNumber(raw) {
  const clean = String(raw ?? "").trim().replace(",", ".");
  const parsed = parseFloat(clean);
  return Number.isFinite(parsed) && parsed > 0 ? clean : "";
}

function normalizeQuantities({ count, weight, weightUnit, volume, volumeUnit }) {
  const parsedCount = parseInt(count, 10);
  const safeCount = Number.isFinite(parsedCount) && parsedCount >= 1 ? parsedCount : 1;

  const safeWeight = parsePositiveNumber(weight);
  const safeWeightUnit = safeWeight ? String(weightUnit || "g").trim() : "";

  const safeVolume = parsePositiveNumber(volume);
  const safeVolumeUnit = safeVolume ? String(volumeUnit || "ml").trim() : "";

  const parts = [];
  if (safeCount > 1) parts.push(`${safeCount} pz`);
  if (safeWeight) parts.push(`${safeWeight} ${safeWeightUnit}`.trim());
  if (safeVolume) parts.push(`${safeVolume} ${safeVolumeUnit}`.trim());

  return {
    count: safeCount,
    weight: safeWeight,
    weightUnit: safeWeightUnit,
    volume: safeVolume,
    volumeUnit: safeVolumeUnit,
    quantity: parts.join(" · ")
  };
}

export function subscribeItems(scope, uid, familyId, onData, onError) {
  const colRef = itemsCollectionRef(scope, uid, familyId);
  if (!colRef) {
    onData([]);
    return () => {};
  }
  const q = query(colRef, orderBy("createdAt", "asc"));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      onData(items);
    },
    (err) => onError?.(err)
  );
}

export async function addListItem(
  scope,
  uid,
  familyId,
  authorName,
  { name, count, weight, weightUnit, volume, volumeUnit, category, subcategory }
) {
  const colRef = itemsCollectionRef(scope, uid, familyId);
  const cleanName = name.trim();
  if (!colRef || !cleanName) return;

  const qtyFields = normalizeQuantities({ count, weight, weightUnit, volume, volumeUnit });

  await addDoc(colRef, {
    name: cleanName,
    ...qtyFields,
    category: category || "pantry",
    subcategory: subcategory || "",
    checked: false,
    addedBy: authorName || "Membro",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
}

export async function updateListItem(
  scope,
  uid,
  familyId,
  itemId,
  { name, count, weight, weightUnit, volume, volumeUnit, category, subcategory }
) {
  const colRef = itemsCollectionRef(scope, uid, familyId);
  const cleanName = name.trim();
  if (!colRef || !itemId || !cleanName) throw new Error("Inserisci il nome del prodotto.");

  const qtyFields = normalizeQuantities({ count, weight, weightUnit, volume, volumeUnit });

  await updateDoc(doc(colRef, itemId), {
    name: cleanName,
    ...qtyFields,
    category: category || "pantry",
    subcategory: subcategory || "",
    updatedAt: serverTimestamp()
  });
}

export async function toggleListItem(scope, uid, familyId, itemId, checked) {
  const colRef = itemsCollectionRef(scope, uid, familyId);
  if (!colRef) return;
  await updateDoc(doc(colRef, itemId), {
    checked: Boolean(checked),
    updatedAt: serverTimestamp()
  });
}

export async function deleteListItem(scope, uid, familyId, itemId) {
  const colRef = itemsCollectionRef(scope, uid, familyId);
  if (!colRef) return;
  await deleteDoc(doc(colRef, itemId));
}

export async function clearCheckedItems(scope, uid, familyId, checkedItems) {
  const colRef = itemsCollectionRef(scope, uid, familyId);
  if (!colRef || !checkedItems.length) return;
  const batch = writeBatch(db);
  checkedItems.forEach((item) => batch.delete(doc(colRef, item.id)));
  await batch.commit();
}