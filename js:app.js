import {
  watchAuth,
  loginWithGoogle,
  loginEmail,
  registerEmail,
  resetPassword,
  logoutUser,
  ensureUserProfile,
  updateDisplayName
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
  toggleListItem,
  deleteListItem,
  clearCheckedItems
} from "./lists.js";
import {
  showBanner,
  setAuthVisible,
  setSheetOpen,
  renderHeader,
  renderLists
} from "./ui.js";

// shortcut: stato in memoria semplice senza store esterno; sufficiente per 2 liste e 4 utenti.
let state = {
  user: null,
  profile: null,
  family: null,
  scope: "family",
  items: [],
  unsubscribe: null
};

function resubscribe() {
  state.unsubscribe?.();
  if (!state.user || !state.profile) return;
  renderHeader(state.scope, state.profile, state.family);
  state.unsubscribe = subscribeItems(
    state.scope,
    state.user.uid,
    state.family?.id || null,
    (items) => {
      state.items = items;
      renderLists(state.items, state.scope, {
        onToggle: (item) =>
          toggleListItem(state.scope, state.user.uid, state.family?.id, item.id, !item.checked)
            .catch((e) => showBanner(e.message)),
        onDelete: (item) =>
          deleteListItem(state.scope, state.user.uid, state.family?.id, item.id)
            .catch((e) => showBanner(e.message))
      });
    },
    () => showBanner("Errore di sincronizzazione.")
  );
}

async function syncSession(user) {
  state.unsubscribe?.();
  state.unsubscribe = null;
  if (!user) {
    state.user = null;
    state.profile = null;
    state.family = null;
    setAuthVisible(true);
    return;
  }
  state.user = user;
  state.profile = await ensureUserProfile(user);
  state.family = await getFamily(state.profile.familyId);
  setAuthVisible(false);
  resubscribe();
}

function bindEvents() {
  document.getElementById("google-login-btn").addEventListener("click", () =>
    loginWithGoogle().catch((e) => showBanner(e.message))
  );

  document.getElementById("email-auth-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const email = document.getElementById("email-input").value;
    const pass = document.getElementById("password-input").value;
    loginEmail(email, pass).catch((err) => showBanner(err.message));
  });

  document.getElementById("email-signup-btn").addEventListener("click", () => {
    const email = document.getElementById("email-input").value;
    const pass = document.getElementById("password-input").value;
    if (!email || pass.length < 6) return showBanner("Inserisci email e password (min. 6 caratteri).");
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
      state.scope = btn.dataset.list;
      resubscribe();
    })
  );

  document.getElementById("add-item-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const nameEl = document.getElementById("item-name-input");
    const qtyEl = document.getElementById("item-qty-input");
    try {
      await addListItem(
        state.scope,
        state.user.uid,
        state.family?.id,
        state.profile.displayName,
        { name: nameEl.value, quantity: qtyEl.value }
      );
      nameEl.value = "";
      qtyEl.value = "";
      nameEl.focus();
    } catch (err) {
      showBanner(err.message);
    }
  });

  document.getElementById("clear-done-btn").addEventListener("click", () => {
    const checked = state.items.filter((i) => i.checked);
    clearCheckedItems(state.scope, state.user.uid, state.family?.id, checked)
      .then(() => showBanner("Articoli presi svuotati."))
      .catch((err) => showBanner(err.message));
  });

  document.getElementById("join-family-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const code = document.getElementById("join-code-input").value;
    try {
      const fam = await joinFamilyByCode(state.user.uid, code);
      state.profile.familyId = fam.id;
      state.family = fam;
      resubscribe();
      showBanner("Collegato alla Lista Famiglia.");
    } catch (err) {
      showBanner(err.message);
    }
  });

  document.getElementById("create-family-btn").addEventListener("click", async () => {
    try {
      const created = await createFamilyGroup(state.user.uid, state.profile.displayName);
      state.profile.familyId = created.id;
      state.family = await getFamily(created.id);
      resubscribe();
      showBanner(`Famiglia creata. Codice: ${created.inviteCode}`);
    } catch (err) {
      showBanner(err.message);
    }
  });

  document.getElementById("open-profile-btn").addEventListener("click", () => setSheetOpen(true));
  document.getElementById("close-profile-btn").addEventListener("click", () => setSheetOpen(false));

  document.getElementById("save-name-btn").addEventListener("click", async () => {
    const val = document.getElementById("display-name-input").value;
    await updateDisplayName(state.user.uid, val);
    state.profile.displayName = val.trim() || state.profile.displayName;
    renderHeader(state.scope, state.profile, state.family);
    showBanner("Nome salvato.");
  });

  document.getElementById("copy-code-btn").addEventListener("click", () => {
    const code = state.family?.inviteCode;
    if (!code) return;
    navigator.clipboard?.writeText(code);
    showBanner("Codice copiato.");
  });

  document.getElementById("regenerate-code-btn").addEventListener("click", async () => {
    if (!state.family?.id) return;
    const nextCode = await regenerateInviteCode(state.family.id);
    state.family.inviteCode = nextCode;
    renderHeader(state.scope, state.profile, state.family);
    showBanner(`Nuovo codice: ${nextCode}`);
  });

  document.getElementById("sign-out-btn").addEventListener("click", () => {
    setSheetOpen(false);
    logoutUser();
  });
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}

bindEvents();
watchAuth(syncSession);