import { CATEGORIES, getCategoryById } from "./categories.js";

const el = (id) => document.getElementById(id);

const CHECK_SVG = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>`;
const TRASH_SVG = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>`;
const FAMILY_ICON_SVG = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`;
const PERSONAL_ICON_SVG = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 0 0-16 0"/></svg>`;

const CAT_ICONS = {
  fresh: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>`,
  pantry: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>`,
  home: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 7v11h-5v-6H9v6H4V10l8-7Z"/></svg>`,
  care: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18M5.5 8.5c2-2 4.5-2 6.5 0s4.5 2 6.5 0"/></svg>`,
  frozen: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v20M4.93 7l14.14 10M19.07 7 4.93 17"/></svg>`
};

let bannerTimer = null;
export function showBanner(message) {
  const banner = el("status-banner");
  banner.textContent = message;
  banner.classList.remove("hidden");
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => banner.classList.add("hidden"), 2600);
}

export function setAuthVisible(visible) {
  el("auth-view").classList.toggle("hidden", !visible);
  el("app-shell").classList.toggle("hidden", visible);
}

export function setSheetOpen(open) {
  const sheet = el("profile-sheet");
  const wasOpen = !sheet.classList.contains("hidden");
  sheet.classList.toggle("hidden", !open);
  document.body.classList.toggle("sheet-open", open);

  if (open && !wasOpen) {
    el("close-profile-btn")?.focus();
  } else if (!open && wasOpen) {
    el("open-profile-btn")?.focus();
  }
}

export function trapSheetFocus(event) {
  const sheet = el("profile-sheet");
  if (sheet.classList.contains("hidden") || event.key !== "Tab") return;

  const focusable = Array.from(
    sheet.querySelectorAll('button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])')
  ).filter((node) => !node.closest(".hidden"));

  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

export function initCategorySelectors() {
  const catSel = el("item-category-select");
  const subSel = el("item-subcategory-select");

  catSel.replaceChildren(
    ...CATEGORIES.map((c) => {
      const opt = document.createElement("option");
      opt.value = c.id;
      opt.textContent = c.label;
      return opt;
    })
  );

  const populateSubs = () => {
    const cat = getCategoryById(catSel.value);
    subSel.replaceChildren(
      ...cat.subcategories.map((sub) => {
        const opt = document.createElement("option");
        opt.value = sub;
        opt.textContent = sub;
        return opt;
      })
    );
  };

  catSel.addEventListener("change", populateSubs);
  populateSubs();
}

export function renderCategoryFilter(selectedCat, onSelectFilter) {
  const bar = el("category-filter-bar");
  const allChip = document.createElement("button");
  allChip.type = "button";
  allChip.className = `chip ${selectedCat === "all" ? "active" : ""}`;
  allChip.textContent = "Tutte";
  allChip.addEventListener("click", () => onSelectFilter("all"));

  const chips = CATEGORIES.map((cat) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `chip ${selectedCat === cat.id ? "active" : ""}`;
    btn.innerHTML = `${CAT_ICONS[cat.id] || ""}<span>${cat.label}</span>`;
    btn.addEventListener("click", () => onSelectFilter(cat.id));
    return btn;
  });

  bar.replaceChildren(allChip, ...chips);
}

export function renderHeader(scope, profile, family) {
  const isFamily = scope === "family";
  const shell = el("app-shell");
  shell.classList.toggle("scope-personal", !isFamily);

  el("active-list-title").textContent = isFamily ? "Lista Famiglia" : "Lista Personale";

  const badge = el("scope-dot");
  badge.innerHTML = isFamily ? FAMILY_ICON_SVG : PERSONAL_ICON_SVG;

  const famLabel = family ? "Famiglia attiva" : "Nessuna famiglia collegata";
  el("member-badge").textContent = `${profile.displayName} · ${famLabel}`;

  const seg = document.querySelector(".segmented");
  seg.dataset.active = isFamily ? "family" : "personal";
  el("tab-family").classList.toggle("active", isFamily);
  el("tab-family").setAttribute("aria-selected", String(isFamily));
  el("tab-personal").classList.toggle("active", !isFamily);
  el("tab-personal").setAttribute("aria-selected", String(!isFamily));

  const needsFamily = isFamily && !family;
  el("join-family-card").classList.toggle("hidden", !needsFamily);
  el("add-item-form").classList.toggle("hidden", needsFamily);
  el("category-filter-bar").classList.toggle("hidden", needsFamily);

  el("display-name-input").value = profile.displayName || "";
  const codeBox = el("family-code-box");
  if (family?.inviteCode) {
    codeBox.classList.remove("hidden");
    el("active-invite-code").textContent = family.inviteCode;
  } else {
    codeBox.classList.add("hidden");
  }
}

function buildRow(item, scope, onToggle, onDelete) {
  const cat = getCategoryById(item.category);
  const li = document.createElement("li");
  li.className = `item-row ${item.checked ? "done" : ""}`;
  li.style.setProperty("--cat-color", `var(${cat.colorVar})`);

  const check = document.createElement("button");
  check.type = "button";
  check.className = "check-btn";
  check.setAttribute("aria-pressed", String(Boolean(item.checked)));
  check.setAttribute("aria-label", item.checked ? `Ripristina ${item.name}` : `Spunta ${item.name}`);
  if (item.checked) check.innerHTML = CHECK_SVG;
  check.addEventListener("click", () => onToggle(item));

  const body = document.createElement("div");
  body.className = "item-body";

  const title = document.createElement("div");
  title.className = "item-title";
  title.textContent = item.quantity ? `${item.name} (${item.quantity})` : item.name;
  body.appendChild(title);

  const tags = document.createElement("div");
  tags.className = "item-tags";

  const badge = document.createElement("span");
  badge.className = "cat-badge";
  const subText = item.subcategory ? ` · ${item.subcategory}` : "";
  badge.innerHTML = `${CAT_ICONS[cat.id] || ""}<span>${cat.label}${subText}</span>`;
  tags.appendChild(badge);

  const metaParts = [];
  if (item.note) metaParts.push(item.note);
  if (scope === "family" && item.addedBy) metaParts.push(`da ${item.addedBy}`);
  if (metaParts.length) {
    const meta = document.createElement("span");
    meta.className = "item-meta";
    meta.textContent = metaParts.join(" · ");
    tags.appendChild(meta);
  }

  body.appendChild(tags);

  const del = document.createElement("button");
  del.type = "button";
  del.className = "del-btn";
  del.setAttribute("aria-label", `Elimina ${item.name}`);
  del.innerHTML = TRASH_SVG;
  del.addEventListener("click", () => onDelete(item));

  li.append(check, body, del);
  return li;
}

export function renderLists(items, scope, categoryFilter, { onToggle, onDelete }) {
  const filtered =
    categoryFilter === "all" ? items : items.filter((i) => (i.category || "pantry") === categoryFilter);
  const todo = filtered.filter((i) => !i.checked);
  const done = filtered.filter((i) => i.checked);

  el("todo-count").textContent = String(todo.length);
  el("done-count").textContent = String(done.length);
  el("clear-done-btn").classList.toggle("hidden", items.filter((i) => i.checked).length === 0);

  const todoUl = el("todo-list");
  const doneUl = el("done-list");
  todoUl.replaceChildren(...todo.map((i) => buildRow(i, scope, onToggle, onDelete)));
  doneUl.replaceChildren(...done.map((i) => buildRow(i, scope, onToggle, onDelete)));
}