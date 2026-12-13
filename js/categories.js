export const CATEGORIES = [
  {
    id: "fresh",
    label: "Fresco & Frigo",
    colorVar: "--cat-fresh",
    subcategories: ["Latticini & Uova", "Frutta & Verdura", "Carne & Pesce", "Salumi & Formaggi"]
  },
  {
    id: "pantry",
    label: "Dispensa",
    colorVar: "--cat-pantry",
    subcategories: ["Pasta & Riso", "Conserve & Sughi", "Colazione & Snack", "Olio, Spezie & Condimenti"]
  },
  {
    id: "home",
    label: "Casa & Pulizia",
    colorVar: "--cat-home",
    subcategories: ["Bucato & Pavimenti", "Cucina & Carta", "Bagno & Stoviglie"]
  },
  {
    id: "care",
    label: "Cura & Persona",
    colorVar: "--cat-care",
    subcategories: ["Igiene personale", "Capelli & Pelle", "Farmacia & Benessere"]
  },
  {
    id: "frozen",
    label: "Surgelati & Bevande",
    colorVar: "--cat-frozen",
    subcategories: ["Surgelati", "Acqua & Bibite", "Vino & Birra"]
  }
];

export function getCategoryById(id) {
  return CATEGORIES.find((c) => c.id === id) || CATEGORIES[1];
}