import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  getDocs,
  writeBatch,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
import { db } from "./firebase-config.js";
import { DEFAULT_CATEGORIES, resolveCategoryColor } from "./categories.js";

function categoriesRef(familyId) {
  return collection(db, "families", familyId, "categories");
}

function slugify(label) {
  return (
    label
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || `cat-${Date.now()}`
  );
}

export async function seedDefaultCategories(familyId) {
  const col = categoriesRef(familyId);
  const existing = await getDocs(col);
  if (!existing.empty) return;

  const batch = writeBatch(db);
  DEFAULT_CATEGORIES.forEach((cat) => {
    batch.set(doc(col, cat.id), {
      label: cat.label,
      colorVar: resolveCategoryColor(cat.id),
      order: cat.order,
      subcategories: cat.subcategories,
      createdAt: serverTimestamp()
    });
  });
  await batch.commit();
}

export function subscribeCategories(familyId, onData, onError) {
  if (!familyId) {
    onData(DEFAULT_CATEGORIES);
    return () => {};
  }
  const q = query(categoriesRef(familyId), orderBy("order", "asc"));
  return onSnapshot(
    q,
    async (snap) => {
      if (snap.empty) {
        await seedDefaultCategories(familyId).catch(() => {});
        onData(DEFAULT_CATEGORIES);
        return;
      }
      const cats = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ...data,
          colorVar: resolveCategoryColor(d.id || data.label)
        };
      });
      onData(cats);
    },
    (err) => onError?.(err)
  );
}

export async function saveCategory(familyId, { id, label, order, subcategories }) {
  const cleanLabel = label.trim();
  if (!familyId || !cleanLabel) throw new Error("Inserisci il nome della categoria.");

  const catId = id || slugify(cleanLabel);
  const cleanSubs = Array.isArray(subcategories)
    ? subcategories.map((s) => s.trim()).filter(Boolean)
    : [];

  await setDoc(
    doc(categoriesRef(familyId), catId),
    {
      label: cleanLabel,
      colorVar: resolveCategoryColor(catId),
      order: Number.isFinite(order) ? order : 99,
      subcategories: cleanSubs,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
}

export async function deleteCategory(familyId, catId, currentItems = []) {
  if (!familyId || !catId) return;
  const inUse = currentItems.some((item) => item.category === catId);
  if (inUse) {
    throw new Error("Categoria in uso da alcuni articoli: spostali prima di eliminarla.");
  }
  await deleteDoc(doc(categoriesRef(familyId), catId));
}