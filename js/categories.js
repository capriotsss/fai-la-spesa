export const AUTO_CATEGORY_COLORS = [
  "--cat-fresh",
  "--cat-pantry",
  "--cat-home",
  "--cat-care",
  "--cat-frozen",
  "--cat-bakery",
  "--cat-drinks",
  "--cat-pets"
];

export const DEFAULT_CATEGORIES = [
  {
    id: "fresh",
    label: "Fresco & Frigo",
    colorVar: "--cat-fresh",
    order: 0,
    subcategories: ["Ortofrutta", "Latticini e uova", "Carne e pesce", "Salumi e formaggi"]
  },
  {
    id: "pantry",
    label: "Dispensa",
    colorVar: "--cat-pantry",
    order: 1,
    subcategories: ["Pasta e riso", "Colazione", "Conserve e condimenti", "Snack e bevande"]
  },
  {
    id: "home",
    label: "Casa & Pulizia",
    colorVar: "--cat-home",
    order: 2,
    subcategories: ["Detersivi", "Carta e sacchetti", "Cucina"]
  },
  {
    id: "care",
    label: "Cura Persona",
    colorVar: "--cat-care",
    order: 3,
    subcategories: ["Igiene", "Farmacia"]
  },
  {
    id: "frozen",
    label: "Surgelati",
    colorVar: "--cat-frozen",
    order: 4,
    subcategories: ["Verdure", "Piatti pronti", "Gelati"]
  }
];

const FIXED_CATEGORY_COLORS = {
  fresh: "--cat-fresh",
  pantry: "--cat-pantry",
  home: "--cat-home",
  care: "--cat-care",
  frozen: "--cat-frozen"
};

export function resolveCategoryColor(idOrLabel) {
  const key = String(idOrLabel || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (FIXED_CATEGORY_COLORS[key]) return FIXED_CATEGORY_COLORS[key];
  if (!key) return "--cat-pantry";

  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return AUTO_CATEGORY_COLORS[hash % AUTO_CATEGORY_COLORS.length];
}

export function getCategoryById(id, categories = DEFAULT_CATEGORIES) {
  const list = categories && categories.length ? categories : DEFAULT_CATEGORIES;
  const found = list.find((c) => c.id === id) || list[0];
  return {
    ...found,
    colorVar: resolveCategoryColor(found.id || found.label)
  };
}