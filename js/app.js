import {
  watchAuth,
  loginWithGoogle,
  completeGoogleRedirect,
  loginEmail,
  registerEmail,
  resetPassword,
  logoutUser,
  ensureUserProfile,
  updateDisplayName,
  deleteAccount
} from "./auth.js";
import {
  createFamilyGroup,
  joinFamilyByCode,
  getFamily,
  regenerateInviteCode
} from "./family.js";
import {
  subscribeItems,
  addListItem,
  updateListItem,
  toggleListItem,
  deleteListItem,
  clearCheckedItems
} from "./lists.js";
import { DEFAULT_CATEGORIES } from "./categories.js";
import {
  subscribeCategories,
  saveCategory,
  deleteCategory
} from "./taxonomy.js";
import {
  showBanner,
  setAuthVisible,
  setSheetState,
  closeAllSheets,
  trapSheetFocus,
  initSheetGestures,
  initMobileComposer,
  setMobileComposerOpen,
  initHoldConfirmButton,
  initSteppers,
  initMeasureUnitSelects,
  triggerHaptic,
  populateCategorySelects,
  bindCategorySelectorPair,
  renderCategoryFilter,
  renderHeader,
  renderLists,
  renderCategoryManager
} from "./ui.js";

// shortcut: stato in memoria semplice senza store esterno; sufficiente per 2 liste e 4 utenti.
let state = {
  user: null,
  profile: null,
  family: null,
  scope: "family",
  categoryFilter: "all",
  categories: DEFAULT_CATEGORIES,
  items: [],
  editingItemId: null,
  editingCatId: null,
  pendingName: "",
  unsubscribeItems: null,
  unsubscribeCats: null
};

let deleteAccountHoldCtrl = null;

function parseSubcategories(raw) {
  return raw
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function openEditItemSheet(item) {
  state.editingItemId = item.id;
  document.getElementById("edit-item-name").value = item.name || "";

  const parsedCount = parseInt(item.count, 10);
  document.getElementById("edit-item-count").value =
    Number.isFinite(parsedCount) && parsedCount >= 1 ? String(parsedCount) : "1";

  document.getElementById("edit-item-weight").value = item.weight || "";
  document.getElementById("edit-item-volume").value = item.volume || "";

  initMeasureUnitSelects({
    addWeightUnit: document.getElementById("item-weight-unit-select").value,
    addVolumeUnit: document.getElementById("item-volume-unit-select").value,
    editWeightUnit: item.weightUnit || "g",
    editVolumeUnit: item.volumeUnit || "L"
  });

  populateCategorySelects(
    "edit-item-category",
    "edit-item-subcategory",
    state.categories,
    item.category,
    item.subcategory
  );
  setSheetState("edit-item-sheet", true);
}

function paintLists() {
  renderCategoryFilter(state.categories, state.categoryFilter, state.items, setCategoryFilter);
  renderLists(state.items, state.scope, state.categoryFilter, state.categories, {
    onToggle: (item) =>
      toggleListItem(state.scope, state.user.uid, state.family?.id, item.id, !item.checked)
        .catch((e) => showBanner(e.message)),
    onEdit: (item) => openEditItemSheet(item),
    onDelete: (item) =>
      deleteListItem(state.scope, state.user.uid, state.family?.id, item.id)
        .catch((e) => showBanner(e.message))
  });
}

function setCategoryFilter(nextFilter) {
  state.categoryFilter = nextFilter;
  paintLists();
}

function resetCategoryForm() {
  state.editingCatId = null;
  document.getElementById("cat-label-input").value = "";
  document.getElementById("cat-subs-input").value = "";
  document.getElementById("save-cat-btn").textContent = "Salva categoria";
}

function refreshCategoryViews() {
  if (
    state.categoryFilter !== "all" &&
    !state.categories.some((c) => c.id === state.categoryFilter)
  ) {
    state.categoryFilter = "all";
  }
  const currentCat = document.getElementById("item-category-select")?.value;
  const currentSub = document.getElementById("item-subcategory-select")?.value;
  populateCategorySelects("item-category-select", "item-subcategory-select", state.categories, currentCat, currentSub);

  renderCategoryManager(state.categories, {
    onEditCat: (cat) => {
      state.editingCatId = cat.id;
      document.getElementById("cat-label-input").value = cat.label || "";
      document.getElementById("cat-subs-input").value = (cat.subcategories || []).join(", ");
      document.getElementById("save-cat-btn").textContent = "Aggiorna categoria";
    },
    onDeleteCat: async (cat) => {
      try {
        await deleteCategory(state.family?.id, cat.id, state.items);
        if (state.editingCatId === cat.id) resetCategoryForm();
        showBanner("Categoria eliminata.");
      } catch (err) {
        showBanner(err.message);
      }
    }
  });
  paintLists();
}

function resubscribeCategories() {
  state.unsubscribeCats?.();
  if (!state.family?.id) {
    state.categories = DEFAULT_CATEGORIES;
    refreshCategoryViews();
    return;
  }
  state.unsubscribeCats = subscribeCategories(
    state.family.id,
    (cats) => {
      state.categories = cats;
      refreshCategoryViews();
    },
    (err) => showBanner(err.message || "Errore caricamento categorie.")
  );
}

function resubscribe() {
  state.unsubscribeItems?.();
  if (!state.user || !state.profile) return;
  renderHeader(state.scope, state.profile, state.family);
  renderCategoryFilter(state.categories, state.categoryFilter, state.items, setCategoryFilter);

  state.unsubscribeItems = subscribeItems(
    state.scope,
    state.user.uid,
    state.family?.id || null,
    (items) => {
      state.items = items;
      paintLists();
    },
    () => showBanner("Errore di sincronizzazione.")
  );
}

async function syncSession(user) {
  state.unsubscribeItems?.();
  state.unsubscribeCats?.();
  state.unsubscribeItems = null;
  state.unsubscribeCats = null;

  if (!user) {
    state.user = null;
    state.profile = null;
    state.family = null;
    state.categories = DEFAULT_CATEGORIES;
    deleteAccountHoldCtrl?.reset();
    closeAllSheets();
    setAuthVisible(true);
    return;
  }
  try {
    state.user = user;
    state.profile = await ensureUserProfile(user, state.pendingName);
    state.pendingName = "";
    state.family = await getFamily(state.profile.familyId);
    setAuthVisible(false);
    resubscribeCategories();
    resubscribe();
  } catch (err) {
    setAuthVisible(true);
    showBanner(err.message || "Errore durante il caricamento del profilo.");
  }
}

function bindEvents() {
  initSteppers();
  initMeasureUnitSelects();
  initSheetGestures();
  initMobileComposer();
  populateCategorySelects("item-category-select", "item-subcategory-select", state.categories);
  bindCategorySelectorPair("item-category-select", "item-subcategory-select", () => state.categories);
  bindCategorySelectorPair("edit-item-category", "edit-item-subcategory", () => state.categories);

  document.getElementById("google-login-btn").addEventListener("click", () => {
    state.pendingName = document.getElementById("signup-name-input").value;
    loginWithGoogle().catch((e) => showBanner(e.message));
  });

  document.getElementById("email-auth-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const email = document.getElementById("email-input").value;
    const pass = document.getElementById("password-input").value;
    loginEmail(email, pass).catch((err) => showBanner(err.message));
  });

  document.getElementById("email-signup-btn").addEventListener("click", () => {
    const nameVal = document.getElementById("signup-name-input").value;
    const email = document.getElementById("email-input").value;
    const pass = document.getElementById("password-input").value;
    if (!email || pass.length < 6) return showBanner("Inserisci email e password (min. 6 caratteri).");
    state.pendingName = nameVal;
    registerEmail(email, pass).catch((err) => showBanner(err.message));
  });

  document.getElementById("reset-password-btn").addEventListener("click", () => {
    const email = document.getElementById("email-input").value;
    if (!email) return showBanner("Inserisci prima l'email.");
    resetPassword(email)
      .then(() => showBanner("Email di recupero inviata."))
      .catch((err) => showBanner(err.message));
  });

  document.querySelectorAll(".seg-btn").forEach((btn) =>
    btn.addEventListener("click", () => {
      const nextScope = btn.dataset.list || "family";
      if (state.scope !== nextScope) {
        triggerHaptic(8);
        state.scope = nextScope;
        resubscribe();
      }
    })
  );

  document.getElementById("add-item-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const nameEl = document.getElementById("item-name-input");
    const countEl = document.getElementById("item-count-input");
    const weightEl = document.getElementById("item-weight-input");
    const weightUnitEl = document.getElementById("item-weight-unit-select");
    const volumeEl = document.getElementById("item-volume-input");
    const volumeUnitEl = document.getElementById("item-volume-unit-select");
    const catEl = document.getElementById("item-category-select");
    const subEl = document.getElementById("item-subcategory-select");

    try {
      await addListItem(
        state.scope,
        state.user.uid,
        state.family?.id,
        state.profile.displayName,
        {
          name: nameEl.value,
          count: countEl.value,
          weight: weightEl.value,
          weightUnit: weightUnitEl.value,
          volume: volumeEl.value,
          volumeUnit: volumeUnitEl.value,
          category: catEl.value,
          subcategory: subEl.value
        }
      );
      triggerHaptic(10);
      nameEl.value = "";
      countEl.value = "1";
      weightEl.value = "";
      volumeEl.value = "";

      if (window.innerWidth < 640) {
        setMobileComposerOpen(false);
        showBanner("Prodotto aggiunto alla lista.");
      } else {
        nameEl.focus();
      }
    } catch (err) {
      showBanner(err.message);
    }
  });

  document.getElementById("edit-item-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.editingItemId) return;
    try {
      await updateListItem(state.scope, state.user.uid, state.family?.id, state.editingItemId, {
        name: document.getElementById("edit-item-name").value,
        count: document.getElementById("edit-item-count").value,
        weight: document.getElementById("edit-item-weight").value,
        weightUnit: document.getElementById("edit-item-weight-unit").value,
        volume: document.getElementById("edit-item-volume").value,
        volumeUnit: document.getElementById("edit-item-volume-unit").value,
        category: document.getElementById("edit-item-category").value,
        subcategory: document.getElementById("edit-item-subcategory").value
      });
      state.editingItemId = null;
      setSheetState("edit-item-sheet", false);
      showBanner("Articolo aggiornato.");
    } catch (err) {
      showBanner(err.message);
    }
  });

  document.getElementById("clear-done-btn").addEventListener("click", () => {
    const checked = state.items.filter((i) => i.checked);
    clearCheckedItems(state.scope, state.user.uid, state.family?.id, checked)
      .then(() => {
        triggerHaptic(12);
        showBanner("Articoli presi svuotati.");
      })
      .catch((err) => showBanner(err.message));
  });

  document.getElementById("join-family-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const code = document.getElementById("join-code-input").value;
    try {
      const fam = await joinFamilyByCode(state.user.uid, code);
      state.profile.familyId = fam.id;
      state.family = fam;
      resubscribeCategories();
      resubscribe();
      showBanner("Collegato alla Lista Famiglia.");
    } catch (err) {
      showBanner(err.message);
    }
  });

  document.getElementById("create-family-btn").addEventListener("click", async () => {
    if (state.profile?.familyId) {
      return showBanner("Sei già in una famiglia.");
    }
    try {
      const created = await createFamilyGroup(state.user.uid, state.profile.displayName);
      state.profile.familyId = created.id;
      state.family = await getFamily(created.id);
      resubscribeCategories();
      resubscribe();
      showBanner(`Famiglia creata. Codice: ${created.inviteCode}`);
    } catch (err) {
      showBanner(err.message);
    }
  });

  document.getElementById("open-profile-btn").addEventListener("click", () => {
    deleteAccountHoldCtrl?.reset();
    setSheetState("profile-sheet", true);
  });
  document.getElementById("manage-categories-btn").addEventListener("click", () => {
    resetCategoryForm();
    setSheetState("categories-sheet", true);
  });

  document.querySelectorAll("[data-close-sheet]").forEach((node) => {
    node.addEventListener("click", () => {
      if (node.dataset.closeSheet === "profile-sheet") {
        deleteAccountHoldCtrl?.reset();
      }
      setSheetState(node.dataset.closeSheet, false);
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      deleteAccountHoldCtrl?.reset();
      closeAllSheets();
    }
    trapSheetFocus(e);
  });

  document.getElementById("category-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.family?.id) return;
    try {
      const existing = state.categories.find((c) => c.id === state.editingCatId);
      await saveCategory(state.family.id, {
        id: state.editingCatId,
        label: document.getElementById("cat-label-input").value,
        order: existing ? existing.order : state.categories.length,
        subcategories: parseSubcategories(document.getElementById("cat-subs-input").value)
      });
      resetCategoryForm();
      showBanner("Categoria salvata.");
    } catch (err) {
      showBanner(err.message);
    }
  });

  document.getElementById("save-name-btn").addEventListener("click", async () => {
    const val = document.getElementById("display-name-input").value;
    try {
      await updateDisplayName(state.user.uid, val);
      state.profile.displayName = val.trim() || state.profile.displayName;
      renderHeader(state.scope, state.profile, state.family);
      showBanner("Nome salvato.");
    } catch (err) {
      showBanner(err.message);
    }
  });

  document.getElementById("copy-code-btn").addEventListener("click", () => {
    const code = state.family?.inviteCode;
    if (!code) return;
    navigator.clipboard?.writeText(code);
    showBanner("Codice copiato.");
  });

  document.getElementById("regenerate-code-btn").addEventListener("click", async () => {
    if (!state.family?.id) return;
    try {
      const nextCode = await regenerateInviteCode(state.family.id);
      state.family.inviteCode = nextCode;
      renderHeader(state.scope, state.profile, state.family);
      showBanner(`Nuovo codice: ${nextCode}`);
    } catch (err) {
      showBanner(err.message);
    }
  });

  document.getElementById("sign-out-btn").addEventListener("click", () => {
    deleteAccountHoldCtrl?.reset();
    closeAllSheets();
    logoutUser();
  });

  deleteAccountHoldCtrl = initHoldConfirmButton("delete-account-btn", {
    duration: 1600,
    resetAfter: 0,
    onConfirm: async () => {
      const btn = document.getElementById("delete-account-btn");
      if (btn) btn.disabled = true;
      try {
        await deleteAccount(state.user, state.profile?.familyId);
        deleteAccountHoldCtrl?.reset();
        closeAllSheets();
        showBanner("Account eliminato.");
      } catch (err) {
        deleteAccountHoldCtrl?.reset();
        if (err.code === "auth/requires-recent-login") {
          showBanner("Per sicurezza rifai l'accesso, poi riprova a eliminare l'account.");
        } else {
          showBanner(err.message || "Errore durante l'eliminazione dell'account.");
        }
      }
    }
  });
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}

bindEvents();
completeGoogleRedirect().catch((err) => showBanner(err.message));
watchAuth(syncSession);