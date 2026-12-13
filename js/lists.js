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
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { db } from "./auth.js";

function itemsCollectionRef(scope, uid, familyId) {
  if (scope === "family") {
    if (!familyId) return null;
    return collection(db, "families", familyId, "items");
  }
  return collection(db, "personalLists", uid, "items");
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
  { name, quantity, category, subcategory }
) {
  const colRef = itemsCollectionRef(scope, uid, familyId);
  const cleanName = name.trim();
  if (!colRef || !cleanName) return;

  await addDoc(colRef, {
    name: cleanName,
    quantity: (quantity || "").trim(),
    category: category || "pantry",
    subcategory: subcategory || "",
    checked: false,
    addedBy: authorName || "Membro",
    createdAt: serverTimestamp(),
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