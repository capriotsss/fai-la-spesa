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
  ensureAppleTouchIcon,
  setAuthMode,
  setAuthVisible,
  setActivePageView,
  initHoldConfirmButton,
  initSteppers,
  initMeasureUnitSelects,
  triggerHaptic,
  populateCategorySelects,
  bindCategorySelectorPair,
  renderCategoryFilter,
  renderHeader,
  renderNotificationsControl,
  renderLists,
  renderCategoryManager
} from "./ui.js";

const NOTIF_PREF_KEY = "failaspesa.notifications.enabled";

let state = {
  user: null,
  profile: null,
  family: null,
  scope: "family",
  activeTab: "family", // "family" | "personal" | "profile"
  activeView: "list",  // "list" | "add" | "edit" | "categories" | "profile"
  categoryFilter: "all",
  categories: DEFAULT_CATEGORIES,
  familyItems: [],
  personalItems: [],
  knownFamilyIds: null,
  knownPersonalIds: null,
  localAddedNames: [],
  editingItemId: null,
  editingCatId: null,
  pendingName: "",
  isDeletingAccount: false,
  unsubscribeFamilyItems: null,
  unsubscribePersonalItems: null,
  unsubscribeCats: null
};

let deleteAccountHoldCtrl = null;

function isNotificationSupported() {
  return typeof window !== "undefined" && "Notification" in window;
}

function getNotificationsEnabledPref() {
  try {
    return localStorage.getItem(NOTIF_PREF_KEY) !== "false";
  } catch {
    return true;
  }
}

function setNotificationsEnabledPref(val) {
  try {
    localStorage.setItem(NOTIF_PREF_KEY, String(Boolean(val)));
  } catch {
    // Ignora in navigazione privata restrittiva
  }
}

function refreshNotificationsUI() {
  const supported = isNotificationSupported();
  const permission = supported ? Notification.permission : "denied";
  renderNotificationsControl({
    supported,
    permission,
    enabled: getNotificationsEnabledPref()
  });
}

async function sendItemAddedNotification(targetScope, item) {
  const listLabel = targetScope === "family" ? "Lista Famiglia" : "Lista Personale";
  const author = (item.addedBy || state.profile?.displayName || "Qualcuno").trim();
  const qty = parseInt(item.count, 10) > 1 ? ` (${parseInt(item.count, 10)}×)` : "";
  const title = "Fai la spesa!";
  const body = `${author} ha aggiunto "${item.name}"${qty} nella ${listLabel}.`;

  if (document.visibilityState === "visible") {
    showBanner(body, 3600);
  }

  if (!isNotificationSupported()) return;
  if (Notification.permission !== "granted" || !getNotificationsEnabledPref()) return;

  const options = {
    body,
    icon: "./icons/icon-192.png",
    badge: "./icons/icon-192.png",
    tag: `new-item-${targetScope}-${item.id}`,
    renotify: true
  };

  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg?.showNotification) {
        await reg.showNotification(title, options);
        return;
      }
    }
    new Notification(title, options);
  } catch {
    // Fallback silenzioso
  }
}

function trackLocalAddition(name) {
  const normalized = String(name || "").trim().toLowerCase();
  if (!normalized) return;
  state.localAddedNames.push({ name: normalized, at: Date.now() });
}

function consumeLocalAddition(name) {
  const now = Date.now();
  const normalized = String(name || "").trim().toLowerCase();
  state.localAddedNames = state.localAddedNames.filter((entry) => now - entry.at < 8000);
  const idx = state.localAddedNames.findIndex((entry) => entry.name === normalized);
  if (idx !== -1) {
    state.localAddedNames.splice(idx, 1);
    return true;
  }
  return false;
}

function handleIncomingItems(targetScope, items) {
  const knownKey = targetScope === "family" ? "knownFamilyIds" : "knownPersonalIds";
  const itemsKey = targetScope === "family" ? "familyItems" : "personalItems";
  const prevKnown = state[knownKey];

  state[itemsKey] = items;

  if (prevKnown === null) {
    state[knownKey] = new Set(items.map((i) => i.id));
  } else {
    const nextKnown = new Set();
    for (const item of items) {
      nextKnown.add(item.id);
      if (!prevKnown.has(item.id) && !item.checked) {
        const isLocalAction = consumeLocalAddition(item.name);
        if (!isLocalAction) {
          sendItemAddedNotification(targetScope, item);
        }
      }
    }
    state[knownKey] = nextKnown;
  }

  if (state.scope === targetScope) {
    paintLists();
  }
}

function getActiveItems() {
  return state.scope === "family" ? state.familyItems : state.personalItems;
}

function formatFirebaseAuthError(err, fallback) {
  switch (err?.code) {
    case "auth/invalid-email":
      return "Indirizzo email non valido.";
    case "auth/user-not-found":
      return "Questa email non è registrata.";
    case "auth/wrong-password":
      return "Password non corretta.";
    case "auth/invalid-credential":
      return "Email non registrata o password non corretta.";
    case "auth/email-already-in-use":
      return "Questa email è già registrata. Torna alla schermata Accedi.";
    case "auth/weak-password":
      return "La password deve contenere almeno 6 caratteri.";
    case "auth/too-many-requests":
      return "Troppi tentativi ravvicinati. Riprova tra qualche minuto.";
    default:
      return err?.message || fallback;
  }
}

function parseSubcategories(raw) {
  return raw
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/* ==========================================================================
   Navigazione tra viste nella pagina principale
   ========================================================================== */

function navigateToView(viewName) {
  state.activeView = viewName;
  if (viewName !== "profile") {
    deleteAccountHoldCtrl?.reset();
  }
  setActivePageView(viewName, state.scope);
  if (state.user && state.profile) {
    renderHeader(state.activeTab, state.scope, state.profile, state.family, viewName);
  }
}

function openAddProductView() {
  if (state.scope === "family" && !state.family) {
    showBanner("Collega prima una famiglia per aggiungere prodotti.");
    return;
  }
  const currentCat = document.getElementById("item-category-select")?.value;
  const currentSub = document.getElementById("item-subcategory-select")?.value;
  populateCategorySelects("item-category-select", "item-subcategory-select", state.categories, currentCat, currentSub);
  navigateToView("add");
  setTimeout(() => document.getElementById("item-name-input")?.focus(), 40);
}

function openEditItemView(item) {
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
  navigateToView("edit");
  setTimeout(() => document.getElementById("edit-item-name")?.focus(), 40);
}

function selectMainTab(tabName) {
  if (tabName === "profile") {
    state.activeTab = "profile";
    refreshNotificationsUI();
    navigateToView("profile");
    return;
  }

  state.scope = tabName === "personal" ? "personal" : "family";
  state.activeTab = state.scope;
  navigateToView("list");
  paintLists();
}

function paintLists() {
  const currentItems = getActiveItems();
  renderCategoryFilter(state.categories, state.categoryFilter, currentItems, setCategoryFilter);
  renderLists(currentItems, state.scope, state.categoryFilter, state.categories, {
    onToggle: (item) =>
      toggleListItem(state.scope, state.user.uid, state.family?.id, item.id, !item.checked)
        .catch((e) => showBanner(e.message)),
    onEdit: (item) => openEditItemView(item),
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
  document.getElementById("cancel-cat-edit-btn")?.classList.add("hidden");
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
      document.getElementById("cancel-cat-edit-btn")?.classList.remove("hidden");
      document.getElementById("cat-label-input")?.focus();
    },
    onDeleteCat: async (cat) => {
      try {
        await deleteCategory(state.family?.id, cat.id, state.familyItems);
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
    (err) => {
      if (state.isDeletingAccount || !state.user) return;
      showBanner(err.message || "Errore caricamento categorie.");
    }
  );
}

function clearItemSubscriptions() {
  state.unsubscribeFamilyItems?.();
  state.unsubscribePersonalItems?.();
  state.unsubscribeFamilyItems = null;
  state.unsubscribePersonalItems = null;
}

function resubscribeAllLists() {
  clearItemSubscriptions();
  if (!state.user || !state.profile) return;

  renderHeader(state.activeTab, state.scope, state.profile, state.family, state.activeView);
  refreshNotificationsUI();
  paintLists();

  state.knownPersonalIds = null;
  state.unsubscribePersonalItems = subscribeItems(
    "personal",
    state.user.uid,
    null,
    (items) => handleIncomingItems("personal", items),
    () => {
      if (state.isDeletingAccount || !state.user) return;
      showBanner("Errore di sincronizzazione.");
    }
  );

  if (state.family?.id) {
    state.knownFamilyIds = null;
    state.unsubscribeFamilyItems = subscribeItems(
      "family",
      state.user.uid,
      state.family.id,
      (items) => handleIncomingItems("family", items),
      () => {
        if (state.isDeletingAccount || !state.user) return;
        showBanner("Errore di sincronizzazione.");
      }
    );
  } else {
    state.familyItems = [];
    state.knownFamilyIds = new Set();
    if (state.scope === "family") paintLists();
  }
}

async function syncSession(user) {
  clearItemSubscriptions();
  state.unsubscribeCats?.();
  state.unsubscribeCats = null;

  if (!user) {
    const wasDeleting = state.isDeletingAccount;
    state.user = null;
    state.profile = null;
    state.family = null;
    state.scope = "family";
    state.activeTab = "family";
    state.activeView = "list";
    state.categories = DEFAULT_CATEGORIES;
    state.familyItems = [];
    state.personalItems = [];
    state.knownFamilyIds = null;
    state.knownPersonalIds = null;
    state.localAddedNames = [];
    state.categoryFilter = "all";
    state.isDeletingAccount = false;
    deleteAccountHoldCtrl?.reset();
    setAuthVisible(true);
    if (wasDeleting) {
      showBanner("Account eliminato.");
    }
    return;
  }
  try {
    state.user = user;
    state.profile = await ensureUserProfile(user, state.pendingName);
    state.pendingName = "";
    state.family = await getFamily(state.profile.familyId);
    setAuthVisible(false);
    navigateToView("list");
    resubscribeCategories();
    resubscribeAllLists();
  } catch (err) {
    setAuthVisible(true);
    showBanner(err.message || "Errore durante il caricamento del profilo.");
  }
}

function bindEvents() {
  ensureAppleTouchIcon();
  initSteppers();
  initMeasureUnitSelects();
  populateCategorySelects("item-category-select", "item-subcategory-select", state.categories);
  bindCategorySelectorPair("item-category-select", "item-subcategory-select", () => state.categories);
  bindCategorySelectorPair("edit-item-category", "edit-item-subcategory", () => state.categories);

  /* Sincronizzazione campi Auth */
  const syncPairs = [
    ["email-input", "signup-email-input"],
    ["signup-email-input", "email-input"],
    ["email-input", "reset-email-input"],
    ["reset-email-input", "email-input"],
    ["password-input", "signup-password-input"],
    ["signup-password-input", "password-input"]
  ];
  syncPairs.forEach(([srcId, dstId]) => {
    const src = document.getElementById(srcId);
    const dst = document.getElementById(dstId);
    src?.addEventListener("input", () => {
      if (dst && dst.value !== src.value) dst.value = src.value;
    });
  });

  document.getElementById("open-signup-view-btn").addEventListener("click", () => {
    triggerHaptic(6);
    setAuthMode("signup");
  });

  document.getElementById("back-to-login-btn").addEventListener("click", () => {
    triggerHaptic(6);
    setAuthMode("login");
  });

  document.getElementById("open-reset-view-btn").addEventListener("click", () => {
    triggerHaptic(6);
    setAuthMode("reset");
  });

  document.getElementById("reset-back-to-login-btn").addEventListener("click", () => {
    triggerHaptic(6);
    setAuthMode("login");
  });

  document.getElementById("google-login-btn").addEventListener("click", () => {
    state.pendingName = "";
    loginWithGoogle().catch((e) => showBanner(formatFirebaseAuthError(e, "Errore accesso con Google.")));
  });

  document.getElementById("email-auth-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const email = document.getElementById("email-input").value;
    const pass = document.getElementById("password-input").value;
    loginEmail(email, pass).catch((err) =>
      showBanner(formatFirebaseAuthError(err, "Errore durante l'accesso."))
    );
  });

  document.getElementById("email-signup-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const nameVal = document.getElementById("signup-name-input").value.trim();
    const email = document.getElementById("signup-email-input").value.trim();
    const pass = document.getElementById("signup-password-input").value;
    if (!nameVal) return showBanner("Inserisci il nome utente.");
    if (!email || pass.length < 6) return showBanner("Inserisci email valida e password (min. 6 caratteri).");
    state.pendingName = nameVal;
    registerEmail(email, pass, nameVal).catch((err) => {
      state.pendingName = "";
      showBanner(formatFirebaseAuthError(err, "Errore durante la creazione dell'account."));
    });
  });

  document.getElementById("password-reset-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const emailInput = document.getElementById("reset-email-input");
    const email = emailInput.value.trim();
    if (!email) {
      emailInput.focus();
      return showBanner("Inserisci la tua email.");
    }
    const btn = document.getElementById("reset-password-submit-btn");
    btn.disabled = true;
    try {
      await resetPassword(email);
      triggerHaptic(10);
      setAuthMode("login");
      showBanner(`Link di ripristino inviato a ${email}. Controlla anche la cartella Spam.`, 5000);
    } catch (err) {
      showBanner(formatFirebaseAuthError(err, "Impossibile inviare l'email di ripristino."), 4000);
    } finally {
      btn.disabled = false;
    }
  });

  /* Segmented Control (Desktop + Floating Glassmorphic Bar Mobile) */
  document.querySelectorAll(".seg-btn").forEach((btn) =>
    btn.addEventListener("click", () => {
      const nextTab = btn.dataset.tab || "family";
      if (state.activeTab !== nextTab || state.activeView !== (nextTab === "profile" ? "profile" : "list")) {
        triggerHaptic(8);
        selectMainTab(nextTab);
      }
    })
  );

  /* Pulsanti apertura viste interne */
  document.getElementById("open-add-view-btn")?.addEventListener("click", () => {
    triggerHaptic(8);
    openAddProductView();
  });

  document.getElementById("desktop-quick-add-btn")?.addEventListener("click", () => {
    triggerHaptic(8);
    openAddProductView();
  });

  document.getElementById("manage-categories-btn")?.addEventListener("click", () => {
    triggerHaptic(8);
    resetCategoryForm();
    navigateToView("categories");
  });

  document.getElementById("cancel-cat-edit-btn")?.addEventListener("click", () => {
    resetCategoryForm();
  });

  document.querySelectorAll("[data-nav-back]").forEach((btn) => {
    btn.addEventListener("click", () => {
      triggerHaptic(6);
      state.editingItemId = null;
      resetCategoryForm();
      state.activeTab = state.scope;
      navigateToView("list");
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && (state.activeView === "add" || state.activeView === "edit" || state.activeView === "categories")) {
      state.editingItemId = null;
      resetCategoryForm();
      state.activeTab = state.scope;
      navigateToView("list");
    }
  });

  /* Form Aggiunta Prodotto nella vista principale */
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

    const itemName = nameEl.value;
    trackLocalAddition(itemName);

    try {
      await addListItem(
        state.scope,
        state.user.uid,
        state.family?.id,
        state.profile.displayName,
        {
          name: itemName,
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
      state.activeTab = state.scope;
      navigateToView("list");
      showBanner("Prodotto aggiunto alla lista.");
    } catch (err) {
      consumeLocalAddition(itemName);
      showBanner(err.message);
    }
  });

  /* Form Modifica Prodotto nella vista principale */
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
      state.activeTab = state.scope;
      navigateToView("list");
      showBanner("Articolo aggiornato.");
    } catch (err) {
      showBanner(err.message);
    }
  });

  document.getElementById("clear-done-btn").addEventListener("click", () => {
    const checked = getActiveItems().filter((i) => i.checked);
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
      resubscribeAllLists();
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
      resubscribeAllLists();
      showBanner(`Famiglia creata. Codice: ${created.inviteCode}`);
    } catch (err) {
      showBanner(err.message);
    }
  });

  document.getElementById("toggle-notifications-btn")?.addEventListener("click", async () => {
    if (!isNotificationSupported()) return;
    if (Notification.permission === "granted") {
      const next = !getNotificationsEnabledPref();
      setNotificationsEnabledPref(next);
      refreshNotificationsUI();
      showBanner(next ? "Notifiche attivate." : "Notifiche disattivate.");
      return;
    }
    try {
      const result = await Notification.requestPermission();
      if (result === "granted") {
        setNotificationsEnabledPref(true);
        triggerHaptic(10);
        showBanner("Notifiche attivate.");
      } else if (result === "denied") {
        showBanner("Permesso notifiche negato dal browser.");
      }
      refreshNotificationsUI();
    } catch {
      showBanner("Impossibile attivare le notifiche su questo dispositivo.");
    }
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
      renderHeader(state.activeTab, state.scope, state.profile, state.family, state.activeView);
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
      renderHeader(state.activeTab, state.scope, state.profile, state.family, state.activeView);
      showBanner(`Nuovo codice: ${nextCode}`);
    } catch (err) {
      showBanner(err.message);
    }
  });

  document.getElementById("sign-out-btn").addEventListener("click", () => {
    deleteAccountHoldCtrl?.reset();
    logoutUser();
  });

  deleteAccountHoldCtrl = initHoldConfirmButton("delete-account-btn", {
    duration: 1600,
    resetAfter: 0,
    onConfirm: async () => {
      const btn = document.getElementById("delete-account-btn");
      if (btn) btn.disabled = true;
      state.isDeletingAccount = true;
      clearItemSubscriptions();
      state.unsubscribeCats?.();
      state.unsubscribeCats = null;

      try {
        await deleteAccount(state.user, state.profile?.familyId);
        deleteAccountHoldCtrl?.reset();
        showBanner("Account eliminato.");
      } catch (err) {
        state.isDeletingAccount = false;
        deleteAccountHoldCtrl?.reset();
        resubscribeCategories();
        resubscribeAllLists();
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