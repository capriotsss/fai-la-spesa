const el = (id) => document.getElementById(id);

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
  el("profile-sheet").classList.toggle("hidden", !open);
}

export function renderHeader(scope, profile, family) {
  el("active-list-title").textContent = scope === "family" ? "Lista Famiglia" : "Lista Personale";
  const famLabel = family ? `Famiglia attiva` : `Nessuna famiglia collegata`;
  el("member-badge").textContent = `${profile.displayName} · ${famLabel}`;
  el("tab-family").classList.toggle("active", scope === "family");
  el("tab-family").setAttribute("aria-selected", String(scope === "family"));
  el("tab-personal").classList.toggle("active", scope === "personal");
  el("tab-personal").setAttribute("aria-selected", String(scope === "personal"));

  const needsFamily = scope === "family" && !family;
  el("join-family-card").classList.toggle("hidden", !needsFamily);
  el("add-item-form").classList.toggle("hidden", needsFamily);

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
  const li = document.createElement("li");
  li.className = `item-row ${item.checked ? "done" : ""}`;

  const check = document.createElement("button");
  check.type = "button";
  check.className = "check-btn";
  check.setAttribute("aria-pressed", String(Boolean(item.checked)));
  check.setAttribute("aria-label", item.checked ? `Ripristina ${item.name}` : `Spunta ${item.name}`);
  check.textContent = item.checked ? "✓" : "";
  check.addEventListener("click", () => onToggle(item));

  const body = document.createElement("div");
  body.className = "item-body";

  const title = document.createElement("div");
  title.className = "item-title";
  title.textContent = item.quantity ? `${item.name} (${item.quantity})` : item.name;
  body.appendChild(title);

  const metaParts = [];
  if (item.note) metaParts.push(item.note);
  if (scope === "family" && item.addedBy) metaParts.push(`da ${item.addedBy}`);
  if (metaParts.length) {
    const meta = document.createElement("div");
    meta.className = "item-meta";
    meta.textContent = metaParts.join(" · ");
    body.appendChild(meta);
  }

  const del = document.createElement("button");
  del.type = "button";
  del.className = "del-btn";
  del.setAttribute("aria-label", `Elimina ${item.name}`);
  del.textContent = "×";
  del.addEventListener("click", () => onDelete(item));

  li.append(check, body, del);
  return li;
}

export function renderLists(items, scope, { onToggle, onDelete }) {
  const todo = items.filter((i) => !i.checked);
  const done = items.filter((i) => i.checked);

  el("todo-count").textContent = String(todo.length);
  el("done-count").textContent = String(done.length);
  el("clear-done-btn").classList.toggle("hidden", done.length === 0);

  const todoUl = el("todo-list");
  const doneUl = el("done-list");
  todoUl.replaceChildren(...todo.map((i) => buildRow(i, scope, onToggle, onDelete)));
  doneUl.replaceChildren(...done.map((i) => buildRow(i, scope, onToggle, onDelete)));
}