import { DEFAULT_CATEGORIES, getCategoryById, resolveCategoryColor } from "./categories.js";

const el = (id) => document.getElementById(id);

export const WEIGHT_UNITS = [
  { value: "g", label: "g", triggerLabel: "g" },
  { value: "kg", label: "kg", triggerLabel: "kg" },
  { value: "etti", label: "etti", triggerLabel: "etti" }
];

export const VOLUME_UNITS = [
  { value: "ml", label: "ml", triggerLabel: "ml" },
  { value: "cl", label: "cl", triggerLabel: "cl" },
  { value: "L", label: "L", triggerLabel: "L" }
];

const CHECK_SVG = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>`;
const MENU_CHECK_SVG = `<svg class="apple-menu-check" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>`;
const CHEVRON_UPDOWN_SVG = `<svg class="picker-chevron" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 15l5 5 5-5M7 9l5-5 5 5"/></svg>`;
const EDIT_SVG = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`;
const TRASH_SVG = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>`;
const FAMILY_ICON_SVG = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`;
const PERSONAL_ICON_SVG = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 0 0-16 0"/></svg>`;

const CAT_ICONS = {
  fresh: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>`,
  pantry: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>`,
  home: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 7v11h-5v-6H9v6H4V10l8-7Z"/></svg>`,
  care: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18M5.5 8.5c2-2 4.5-2 6.5 0s4.5 2 6.5 0"/></svg>`,
  frozen: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v20M4.93 7l14.14 10M19.07 7 4.93 17"/></svg>`
};

let bannerTimer = null;
let lastTrigger = null;
let activePickerTrigger = null;
let pickerListenersBound = false;

export function triggerHaptic(pattern = 10) {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignora su browser che bloccano la vibrazione senza interazione
    }
  }
}

export function showBanner(message, durationMs = 2800) {
  const banner = el("status-banner");
  banner.textContent = message;
  banner.classList.remove("hidden");
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => banner.classList.add("hidden"), durationMs);
}

export function ensureAppleTouchIcon() {
  const link = el("apple-touch-icon-link");
  if (!link) return;

  const drawIconDataUrl = (size) => {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, "#229965");
    grad.addColorStop(1, "#135d3c");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const s = size / 64;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3.8 * s;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.beginPath();
    ctx.moveTo(15 * s, 19 * s);
    ctx.lineTo(20.5 * s, 19 * s);
    ctx.lineTo(25.3 * s, 40.5 * s);
    ctx.quadraticCurveTo(25.8 * s, 42.45 * s, 27.74 * s, 42.45 * s);
    ctx.lineTo(45.14 * s, 42.45 * s);
    ctx.quadraticCurveTo(47.0 * s, 42.45 * s, 47.55 * s, 40.6 * s);
    ctx.lineTo(51 * s, 26 * s);
    ctx.lineTo(22.5 * s, 26 * s);
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(28 * s, 49.5 * s, 3.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(44 * s, 49.5 * s, 3.2 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#a7f3d0";
    ctx.lineWidth = 3.2 * s;
    ctx.beginPath();
    ctx.moveTo(32 * s, 33.5 * s);
    ctx.lineTo(35.2 * s, 36.7 * s);
    ctx.lineTo(41.5 * s, 30 * s);
    ctx.stroke();

    return canvas.toDataURL("image/png");
  };

  fetch(link.href, { method: "HEAD" })
    .then((res) => {
      if (!res.ok) {
        const dataUrl = drawIconDataUrl(180);
        if (dataUrl) link.href = dataUrl;
      }
    })
    .catch(() => {
      const dataUrl = drawIconDataUrl(180);
      if (dataUrl) link.href = dataUrl;
    });
}

export function setAuthMode(mode = "login") {
  const loginView = el("auth-login-view");
  const signupView = el("auth-signup-view");
  const resetView = el("auth-reset-view");
  if (!loginView || !signupView || !resetView) return;

  const loginEmailEl = el("email-input");
  const loginPassEl = el("password-input");
  const signupEmailEl = el("signup-email-input");
  const signupPassEl = el("signup-password-input");
  const resetEmailEl = el("reset-email-input");

  const wasSignup = !signupView.classList.contains("hidden");
  const wasReset = !resetView.classList.contains("hidden");

  if (mode === "signup") {
    if (loginEmailEl && signupEmailEl) signupEmailEl.value = loginEmailEl.value;
    if (loginPassEl && signupPassEl) signupPassEl.value = loginPassEl.value;
  } else if (mode === "reset") {
    if (loginEmailEl && resetEmailEl) resetEmailEl.value = loginEmailEl.value;
  } else if (mode === "login") {
    if (wasSignup) {
      if (signupEmailEl && loginEmailEl) loginEmailEl.value = signupEmailEl.value;
      if (signupPassEl && loginPassEl) loginPassEl.value = signupPassEl.value;
    } else if (wasReset) {
      if (resetEmailEl && loginEmailEl) loginEmailEl.value = resetEmailEl.value;
    }
  }

  loginView.classList.toggle("hidden", mode !== "login");
  signupView.classList.toggle("hidden", mode !== "signup");
  resetView.classList.toggle("hidden", mode !== "reset");

  if (mode === "signup") {
    (el("signup-name-input")?.value ? signupEmailEl : el("signup-name-input"))?.focus();
  } else if (mode === "reset") {
    resetEmailEl?.focus();
  } else {
    loginEmailEl?.focus();
  }
}

export function setAuthVisible(visible) {
  el("auth-view").classList.toggle("hidden", !visible);
  el("app-shell").classList.toggle("hidden", visible);
  if (visible) {
    setAuthMode("login");
  }
}

/* ==========================================================================
   Hold-to-Confirm Button (Azione distruttiva stile Apple)
   ========================================================================== */

export function initHoldConfirmButton(buttonId, { duration = 1600, resetAfter = 1800, onConfirm } = {}) {
  const btn = el(buttonId);
  if (!btn) return null;

  btn.style.setProperty("--hold-duration", `${duration}ms`);

  let confirmTimer = null;
  let resetTimer = null;
  let activePointerId = null;
  let isHolding = false;
  let status = "idle";

  const setStatus = (next) => {
    status = next;
    btn.dataset.status = next;
    btn.setAttribute("aria-busy", String(next === "holding"));
  };

  const clearTimers = () => {
    if (confirmTimer !== null) {
      window.clearTimeout(confirmTimer);
      confirmTimer = null;
    }
    if (resetTimer !== null) {
      window.clearTimeout(resetTimer);
      resetTimer = null;
    }
  };

  const releaseCapture = (pointerId) => {
    if (pointerId !== null && btn.hasPointerCapture(pointerId)) {
      btn.releasePointerCapture(pointerId);
    }
  };

  const cancel = () => {
    if (!isHolding) return;
    isHolding = false;
    const prevId = activePointerId;
    activePointerId = null;
    if (confirmTimer !== null) {
      window.clearTimeout(confirmTimer);
      confirmTimer = null;
    }
    releaseCapture(prevId);
    setStatus("idle");
  };

  const reset = () => {
    isHolding = false;
    const prevId = activePointerId;
    activePointerId = null;
    clearTimers();
    releaseCapture(prevId);
    btn.disabled = false;
    delete btn.dataset.input;
    setStatus("idle");
  };

  const complete = () => {
    if (!isHolding) return;
    isHolding = false;
    const prevId = activePointerId;
    activePointerId = null;
    confirmTimer = null;
    releaseCapture(prevId);
    setStatus("confirmed");
    triggerHaptic(18);
    onConfirm?.(btn.dataset.input || "pointer");

    if (resetAfter > 0) {
      resetTimer = window.setTimeout(() => {
        if (status === "confirmed") {
          setStatus("idle");
        }
        resetTimer = null;
      }, resetAfter);
    }
  };

  const start = (inputMode) => {
    if (btn.disabled || status === "confirmed" || isHolding) return;
    if (resetTimer !== null) {
      window.clearTimeout(resetTimer);
      resetTimer = null;
    }
    btn.dataset.input = inputMode;
    isHolding = true;
    setStatus("holding");
    triggerHaptic(8);
    confirmTimer = window.setTimeout(complete, duration);
  };

  btn.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0 || btn.disabled) return;
    activePointerId = e.pointerId;
    btn.setPointerCapture(e.pointerId);
    start("pointer");
  });

  btn.addEventListener("pointermove", (e) => {
    if (!isHolding || activePointerId !== e.pointerId) return;
    const rect = btn.getBoundingClientRect();
    const pad = 8;
    const outside =
      e.clientX < rect.left - pad ||
      e.clientX > rect.right + pad ||
      e.clientY < rect.top - pad ||
      e.clientY > rect.bottom + pad;
    if (outside) cancel();
  });

  const handlePointerEnd = (e) => {
    if (activePointerId !== e.pointerId) return;
    cancel();
  };

  btn.addEventListener("pointerup", handlePointerEnd);
  btn.addEventListener("pointercancel", handlePointerEnd);
  btn.addEventListener("lostpointercapture", cancel);
  btn.addEventListener("blur", cancel);

  btn.addEventListener("keydown", (e) => {
    if (e.repeat || (e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();
    start("keyboard");
  });

  btn.addEventListener("keyup", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    cancel();
  });

  return { cancel, reset };
}

/* ==========================================================================
   Pop-up Aggiungi Prodotto (solo smartphone < 640px)
   ========================================================================== */

export function setMobileComposerOpen(open) {
  closeAppleMenu();
  const dock = el("composer-dock");
  if (!dock) return;
  const card = dock.querySelector(".composer-sheet-card");
  if (card) {
    card.style.transform = "";
    card.style.transition = "";
  }
  dock.classList.toggle("mobile-open", open);
  const anySheetOpen = Boolean(document.querySelector(".sheet:not(.hidden)"));
  document.body.classList.toggle("sheet-open", open || anySheetOpen);

  if (open) {
    triggerHaptic(8);
    setTimeout(() => el("item-name-input")?.focus(), 80);
  }
}

export function initMobileComposer() {
  const openBtn = el("mobile-open-add-btn");
  const closeBtn = el("mobile-close-add-btn");
  const backdrop = el("composer-backdrop");
  const dragZone = document.querySelector("[data-composer-drag]");
  const dock = el("composer-dock");
  const card = dock?.querySelector(".composer-sheet-card");

  openBtn?.addEventListener("click", () => setMobileComposerOpen(true));
  closeBtn?.addEventListener("click", () => setMobileComposerOpen(false));
  backdrop?.addEventListener("click", () => setMobileComposerOpen(false));

  if (dragZone && dock && card) {
    let startY = 0;
    let currentY = 0;
    let dragging = false;

    dragZone.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button")) return;
      closeAppleMenu();
      dragging = true;
      startY = e.clientY;
      card.style.transition = "none";
      dragZone.setPointerCapture(e.pointerId);
    });

    dragZone.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const delta = e.clientY - startY;
      currentY = delta < 0 ? (delta * 100 * 0.4) / (100 + 0.4 * Math.abs(delta)) : delta;
      card.style.transform = `translate3d(0, ${currentY}px, 0)`;
    });

    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      if (dragZone.hasPointerCapture(e.pointerId)) {
        dragZone.releasePointerCapture(e.pointerId);
      }
      if (currentY > 110) {
        card.style.transition = "transform 220ms cubic-bezier(0.32, 0.72, 0, 1)";
        card.style.transform = "translate3d(0, 105%, 0)";
        triggerHaptic(10);
        setTimeout(() => setMobileComposerOpen(false), 210);
      } else {
        card.style.transition = "transform 300ms cubic-bezier(0.22, 1, 0.36, 1)";
        card.style.transform = "translate3d(0, 0, 0)";
      }
      currentY = 0;
    };

    dragZone.addEventListener("pointerup", endDrag);
    dragZone.addEventListener("pointercancel", endDrag);
  }
}

/* ==========================================================================
   Stepper Numerico Intero (Pezzi)
   ========================================================================== */

export function initSteppers() {
  document.querySelectorAll(".stepper-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = el(btn.dataset.target);
      if (!input) return;
      const step = parseInt(btn.dataset.step, 10) || 0;
      const min = parseInt(input.min, 10) || 1;
      const max = parseInt(input.max, 10) || 999;
      const current = parseInt(input.value, 10) || 1;
      const next = Math.max(min, Math.min(max, current + step));
      input.value = String(next);
      triggerHaptic(6);
    });
  });

  document.querySelectorAll(".stepper-value").forEach((input) => {
    input.addEventListener("blur", () => {
      const val = parseInt(input.value, 10);
      input.value = String(Number.isFinite(val) && val >= 1 ? Math.min(999, val) : 1);
    });
  });
}

/* ==========================================================================
   Selettore Apple HIG custom (Pop-up Button + Menu traslucido 3 righe)
   ========================================================================== */

export function closeAppleMenu() {
  const portal = el("apple-menu-portal");
  if (!portal || portal.classList.contains("hidden")) return;
  portal.classList.add("hidden");
  portal.classList.remove("apple-menu--compact");
  portal.replaceChildren();
  if (activePickerTrigger) {
    activePickerTrigger.setAttribute("aria-expanded", "false");
    activePickerTrigger = null;
  }
}

function positionAppleMenu(trigger, portal, isCompact) {
  const rect = trigger.getBoundingClientRect();
  const margin = 8;
  const gap = 6;
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const width = isCompact ? rect.width : Math.max(rect.width, 130);
  const clampedWidth = Math.min(width, vw - margin * 2);

  portal.style.width = `${clampedWidth}px`;
  portal.style.left = `${Math.max(margin, Math.min(rect.left, vw - clampedWidth - margin))}px`;

  const menuHeight = portal.offsetHeight || 152;
  const spaceBelow = vh - rect.bottom - margin;
  const spaceAbove = rect.top - margin;

  if (spaceBelow >= menuHeight || spaceBelow >= spaceAbove) {
    portal.style.top = `${Math.min(rect.bottom + gap, vh - menuHeight - margin)}px`;
    portal.style.bottom = "auto";
    portal.style.setProperty("--menu-origin", "top center");
  } else {
    portal.style.top = "auto";
    portal.style.bottom = `${Math.max(margin, vh - rect.top + gap)}px`;
    portal.style.setProperty("--menu-origin", "bottom center");
  }
}

function openAppleMenu(selectEl, trigger, options) {
  const portal = el("apple-menu-portal");
  if (!portal) return;

  if (activePickerTrigger === trigger && !portal.classList.contains("hidden")) {
    closeAppleMenu();
    return;
  }

  closeAppleMenu();
  activePickerTrigger = trigger;
  trigger.setAttribute("aria-expanded", "true");
  triggerHaptic(6);

  const isCompact = Boolean(trigger.closest(".measure-unit-picker"));
  portal.classList.toggle("apple-menu--compact", isCompact);

  const items = options.map((opt) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "apple-menu-item";
    btn.setAttribute("role", "option");
    const isSelected = String(selectEl.value) === String(opt.value);
    btn.setAttribute("aria-selected", String(isSelected));

    const main = document.createElement("span");
    main.className = "apple-menu-item-main";

    if (opt.colorVar) {
      const swatch = document.createElement("span");
      swatch.className = "picker-swatch";
      swatch.style.setProperty("--swatch-color", `var(${opt.colorVar})`);
      main.appendChild(swatch);
    }

    const lbl = document.createElement("span");
    lbl.className = "apple-menu-item-label";
    lbl.textContent = opt.label;
    main.appendChild(lbl);

    btn.appendChild(main);
    btn.insertAdjacentHTML("beforeend", MENU_CHECK_SVG);

    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      triggerHaptic(8);
      selectEl.value = opt.value;
      selectEl.dispatchEvent(new Event("change", { bubbles: true }));
      syncApplePicker(selectEl.id, options);
      closeAppleMenu();
      trigger.focus();
    });

    return btn;
  });

  portal.replaceChildren(...items);
  portal.classList.remove("hidden");
  positionAppleMenu(trigger, portal, isCompact);

  const selectedBtn = portal.querySelector('[aria-selected="true"]') || portal.querySelector(".apple-menu-item");
  selectedBtn?.focus();
}

function ensurePickerGlobalListeners() {
  if (pickerListenersBound) return;
  pickerListenersBound = true;

  document.addEventListener("pointerdown", (e) => {
    const portal = el("apple-menu-portal");
    if (!portal || portal.classList.contains("hidden")) return;
    if (portal.contains(e.target) || activePickerTrigger?.contains(e.target)) return;
    closeAppleMenu();
  });

  window.addEventListener("resize", closeAppleMenu, { passive: true });
  window.addEventListener("scroll", (e) => {
    const portal = el("apple-menu-portal");
    if (!portal || portal.classList.contains("hidden")) return;
    if (e.target === portal || portal.contains(e.target)) return;
    closeAppleMenu();
  }, { passive: true, capture: true });

  document.addEventListener("keydown", (e) => {
    const portal = el("apple-menu-portal");
    if (!portal || portal.classList.contains("hidden")) return;

    const opts = Array.from(portal.querySelectorAll(".apple-menu-item"));
    const idx = opts.indexOf(document.activeElement);

    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      const prev = activePickerTrigger;
      closeAppleMenu();
      prev?.focus();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      opts[(idx + 1) % opts.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      opts[(idx - 1 + opts.length) % opts.length]?.focus();
    }
  });
}

export function syncApplePicker(selectId, options) {
  ensurePickerGlobalListeners();
  const selectEl = el(selectId);
  const host = document.querySelector(`.apple-picker[data-for="${selectId}"]`);
  if (!selectEl || !host) return;

  const list = options.length ? options : [{ value: "", label: "Nessuna", triggerLabel: "Nessuna" }];
  const current = list.find((o) => String(o.value) === String(selectEl.value)) || list[0];
  selectEl.value = current.value;

  let trigger = host.querySelector(".picker-trigger");
  if (!trigger) {
    trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "picker-trigger";
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    host.replaceChildren(trigger);
  }

  trigger.onclick = () => openAppleMenu(selectEl, trigger, list);

  const main = document.createElement("span");
  main.className = "picker-trigger-main";

  if (current.colorVar) {
    const swatch = document.createElement("span");
    swatch.className = "picker-swatch";
    swatch.style.setProperty("--swatch-color", `var(${current.colorVar})`);
    main.appendChild(swatch);
  }

  const label = document.createElement("span");
  label.className = "picker-label";
  label.textContent = current.triggerLabel || current.value || current.label;
  main.appendChild(label);

  trigger.replaceChildren(main);
  trigger.insertAdjacentHTML("beforeend", CHEVRON_UPDOWN_SVG);
}

export function initMeasureUnitSelects({
  addWeightUnit = "g",
  addVolumeUnit = "L",
  editWeightUnit = "g",
  editVolumeUnit = "L"
} = {}) {
  const configs = [
    ["item-weight-unit-select", WEIGHT_UNITS, addWeightUnit],
    ["item-volume-unit-select", VOLUME_UNITS, addVolumeUnit],
    ["edit-item-weight-unit", WEIGHT_UNITS, editWeightUnit],
    ["edit-item-volume-unit", VOLUME_UNITS, editVolumeUnit]
  ];

  configs.forEach(([id, opts, val]) => {
    const sel = el(id);
    if (!sel) return;
    sel.replaceChildren(
      ...opts.map((opt) => {
        const o = document.createElement("option");
        o.value = opt.value;
        o.textContent = opt.label;
        return o;
      })
    );
    sel.value = opts.some((o) => o.value === val) ? val : opts[0].value;
    syncApplePicker(id, opts);
  });
}

/* ==========================================================================
   Gestione Sheet
   ========================================================================== */

export function setSheetState(sheetId, open) {
  closeAppleMenu();
  const sheet = el(sheetId);
  if (!sheet) return;
  const panel = sheet.querySelector(".sheet-panel");
  const wasOpen = !sheet.classList.contains("hidden");

  if (panel) {
    panel.style.transform = "";
    panel.style.transition = "";
  }

  sheet.classList.toggle("hidden", !open);

  const anySheetOpen = Boolean(document.querySelector(".sheet:not(.hidden)"));
  const composerOpen = el("composer-dock")?.classList.contains("mobile-open");
  document.body.classList.toggle("sheet-open", anySheetOpen || Boolean(composerOpen));

  if (open && !wasOpen) {
    lastTrigger = document.activeElement;
    triggerHaptic(8);
    sheet.querySelector("input, button")?.focus();
  } else if (!open && wasOpen && lastTrigger?.focus) {
    lastTrigger.focus();
  }
}

export function closeAllSheets() {
  closeAppleMenu();
  setMobileComposerOpen(false);
  document.querySelectorAll(".sheet:not(.hidden)").forEach((s) => {
    const panel = s.querySelector(".sheet-panel");
    if (panel) {
      panel.style.transform = "";
      panel.style.transition = "";
    }
    s.classList.add("hidden");
  });
  document.body.classList.remove("sheet-open");
}

export function initSheetGestures() {
  document.querySelectorAll("[data-sheet-drag]").forEach((zone) => {
    const sheet = zone.closest(".sheet");
    const panel = sheet?.querySelector(".sheet-panel");
    if (!sheet || !panel) return;

    let startY = 0;
    let currentY = 0;
    let lastY = 0;
    let lastTime = 0;
    let velocity = 0;
    let dragging = false;

    zone.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button")) return;
      closeAppleMenu();
      dragging = true;
      startY = e.clientY;
      lastY = startY;
      lastTime = performance.now();
      velocity = 0;
      panel.style.transition = "none";
      zone.setPointerCapture(e.pointerId);
    });

    zone.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const now = performance.now();
      const dt = Math.max(now - lastTime, 1);
      velocity = ((e.clientY - lastY) / dt) * 1000;
      lastY = e.clientY;
      lastTime = now;

      const delta = e.clientY - startY;
      if (delta < 0) {
        const damped = (delta * 120 * 0.45) / (120 + 0.45 * Math.abs(delta));
        currentY = damped;
      } else {
        currentY = delta;
      }
      panel.style.transform = `translate3d(0, ${currentY}px, 0)`;
    });

    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      if (zone.hasPointerCapture(e.pointerId)) {
        zone.releasePointerCapture(e.pointerId);
      }

      const d = 0.992;
      const projected = currentY + (velocity / 1000) * (d / (1 - d));
      const shouldClose = projected > 110 || currentY > 140;

      if (shouldClose) {
        panel.style.transition = "transform 220ms cubic-bezier(0.32, 0.72, 0, 1)";
        panel.style.transform = "translate3d(0, 105%, 0)";
        triggerHaptic(10);
        setTimeout(() => setSheetState(sheet.id, false), 210);
      } else {
        panel.style.transition = "transform 320ms cubic-bezier(0.22, 1, 0.36, 1)";
        panel.style.transform = "translate3d(0, 0, 0)";
      }
      currentY = 0;
    };

    zone.addEventListener("pointerup", endDrag);
    zone.addEventListener("pointercancel", endDrag);
  });
}

export function trapSheetFocus(event) {
  const sheet = document.querySelector(".sheet:not(.hidden)");
  if (!sheet || event.key !== "Tab") return;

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

/* ==========================================================================
   Popolamento Categorie & Sottocategorie Isolate per Categoria
   ========================================================================== */

export function populateCategorySelects(catSelectId, subSelectId, categories = DEFAULT_CATEGORIES, selectedCatId, selectedSub) {
  const catSel = el(catSelectId);
  const subSel = el(subSelectId);
  if (!catSel || !subSel) return;

  const list = categories.length ? categories : DEFAULT_CATEGORIES;
  const prevCat = selectedCatId || catSel.value;

  catSel.replaceChildren(
    ...list.map((c) => {
      const opt = document.createElement("option");
      opt.value = c.id;
      opt.textContent = c.label;
      return opt;
    })
  );

  catSel.value = list.some((c) => c.id === prevCat) ? prevCat : list[0].id;

  const catOptions = list.map((c) => ({
    value: c.id,
    label: c.label,
    triggerLabel: c.label,
    colorVar: resolveCategoryColor(c.id || c.label)
  }));
  syncApplePicker(catSelectId, catOptions);

  const activeCat = getCategoryById(catSel.value, list);
  const subs = Array.isArray(activeCat.subcategories) ? activeCat.subcategories : [];
  const subOptions = [
    { value: "", label: "Nessuna", triggerLabel: "Nessuna" },
    ...subs.map((sub) => ({
      value: sub,
      label: sub,
      triggerLabel: sub
    }))
  ];

  subSel.replaceChildren(
    ...subOptions.map((opt) => {
      const o = document.createElement("option");
      o.value = opt.value;
      o.textContent = opt.label;
      return o;
    })
  );

  subSel.value = selectedSub && subs.includes(selectedSub) ? selectedSub : "";
  syncApplePicker(subSelectId, subOptions);
}

export function bindCategorySelectorPair(catSelectId, subSelectId, getCategories) {
  const catSel = el(catSelectId);
  catSel.addEventListener("change", () => {
    populateCategorySelects(catSelectId, subSelectId, getCategories(), catSel.value, "");
  });
}

export function renderCategoryFilter(categories, selectedCat, items = [], onSelectFilter) {
  const sel = el("category-filter-select");
  if (!sel) return;

  const todoItems = items.filter((i) => !i.checked);
  const filterOptions = [
    {
      value: "all",
      label: `Tutte le categorie (${todoItems.length})`,
      triggerLabel: `Filtra: Tutte (${todoItems.length})`,
      colorVar: "--cat-all"
    },
    ...categories.map((cat) => {
      const count = todoItems.filter((i) => (i.category || "pantry") === cat.id).length;
      return {
        value: cat.id,
        label: `${cat.label} (${count})`,
        triggerLabel: `Filtra: ${cat.label} (${count})`,
        colorVar: resolveCategoryColor(cat.id || cat.label)
      };
    })
  ];

  sel.replaceChildren(
    ...filterOptions.map((opt) => {
      const o = document.createElement("option");
      o.value = opt.value;
      o.textContent = opt.label;
      return o;
    })
  );

  sel.value = filterOptions.some((o) => o.value === selectedCat) ? selectedCat : "all";
  sel.onchange = () => onSelectFilter(sel.value);

  syncApplePicker("category-filter-select", filterOptions);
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

  document.querySelectorAll(".segmented").forEach((seg) => {
    seg.dataset.active = isFamily ? "family" : "personal";
  });

  document.querySelectorAll('.seg-btn[data-list="family"]').forEach((btn) => {
    btn.classList.toggle("active", isFamily);
    btn.setAttribute("aria-selected", String(isFamily));
  });

  document.querySelectorAll('.seg-btn[data-list="personal"]').forEach((btn) => {
    btn.classList.toggle("active", !isFamily);
    btn.setAttribute("aria-selected", String(!isFamily));
  });

  const needsFamily = isFamily && !family;
  el("join-family-card").classList.toggle("hidden", !needsFamily);
  el("composer-dock").classList.toggle("hidden", needsFamily);
  el("mobile-add-bar")?.classList.toggle("hidden", needsFamily);
  el("category-filter-section").classList.toggle("hidden", needsFamily);
  el("manage-categories-btn").classList.toggle("hidden", !family);

  el("display-name-input").value = profile.displayName || "";

  const codeBox = el("family-code-box");
  if (family?.inviteCode) {
    codeBox.classList.remove("hidden");
    el("active-invite-code").textContent = family.inviteCode;
  } else {
    codeBox.classList.add("hidden");
  }
}

export function renderNotificationsControl({ supported, permission, enabled }) {
  const box = el("notifications-box");
  const statusEl = el("notifications-status-text");
  const btn = el("toggle-notifications-btn");
  if (!box || !statusEl || !btn) return;

  if (!supported) {
    statusEl.textContent = "Non supportate su questo browser (su iPhone aggiungi l'app alla schermata Home).";
    btn.classList.add("hidden");
    return;
  }

  btn.classList.remove("hidden");

  if (permission === "denied") {
    statusEl.textContent = "Bloccate dal browser. Abilitale nelle impostazioni del sito.";
    btn.textContent = "Bloccate";
    btn.disabled = true;
    return;
  }

  btn.disabled = false;
  if (permission === "granted" && enabled) {
    statusEl.textContent = "Attive: ricevi un avviso quando viene aggiunto un prodotto.";
    btn.textContent = "Disattiva";
  } else {
    statusEl.textContent = "Disattivate: attiva per sapere chi aggiunge prodotti.";
    btn.textContent = "Attiva";
  }
}

function formatMeasureSummary(item) {
  const parts = [];
  if (item.weight) {
    parts.push(`${item.weight} ${item.weightUnit || "g"}`.trim());
  }
  if (item.volume) {
    parts.push(`${item.volume} ${item.volumeUnit || "ml"}`.trim());
  }
  return parts.length ? `(${parts.join(" · ")})` : "";
}

function buildRow(item, scope, categories, { onToggle, onEdit, onDelete }) {
  const cat = getCategoryById(item.category, categories);
  const li = document.createElement("li");
  li.className = `item-row ${item.checked ? "done" : ""}`;
  li.style.setProperty("--cat-color", `var(${cat.colorVar})`);

  const check = document.createElement("button");
  check.type = "button";
  check.className = "check-btn";
  check.setAttribute("aria-pressed", String(Boolean(item.checked)));
  check.setAttribute("aria-label", item.checked ? `Ripristina ${item.name}` : `Spunta ${item.name}`);

  const circle = document.createElement("span");
  circle.className = "check-circle";
  if (item.checked) circle.innerHTML = CHECK_SVG;
  check.appendChild(circle);

  check.addEventListener("click", () => {
    triggerHaptic(item.checked ? 8 : 14);
    onToggle(item);
  });

  const body = document.createElement("div");
  body.className = "item-body";

  const titleRow = document.createElement("div");
  titleRow.className = "item-title-row";

  const countVal = parseInt(item.count, 10);
  if (Number.isFinite(countVal) && countVal > 1) {
    const piecesPill = document.createElement("span");
    piecesPill.className = "item-pieces-pill";
    piecesPill.textContent = `${countVal}×`;
    titleRow.appendChild(piecesPill);
  }

  const title = document.createElement("span");
  title.className = "item-title";
  title.textContent = item.name;
  titleRow.appendChild(title);

  const measureText = formatMeasureSummary(item);
  if (measureText) {
    const measure = document.createElement("span");
    measure.className = "item-measure-tag";
    measure.textContent = measureText;
    titleRow.appendChild(measure);
  }

  body.appendChild(titleRow);

  const hierarchy = document.createElement("div");
  hierarchy.className = "cat-hierarchy";

  const primaryLine = document.createElement("div");
  primaryLine.className = "cat-primary-line";

  const badge = document.createElement("span");
  badge.className = "cat-badge";
  badge.innerHTML = `${CAT_ICONS[cat.id] || ""}<span>${cat.label}</span>`;
  primaryLine.appendChild(badge);

  if (scope === "family" && item.addedBy) {
    const meta = document.createElement("span");
    meta.className = "item-meta";
    meta.textContent = `da ${item.addedBy}`;
    primaryLine.appendChild(meta);
  }

  hierarchy.appendChild(primaryLine);

  if (item.subcategory) {
    const subBranch = document.createElement("div");
    subBranch.className = "cat-sub-branch";
    subBranch.innerHTML = `<span class="cat-sub-connector" aria-hidden="true"></span><span class="cat-sub-label">${item.subcategory}</span>`;
    hierarchy.appendChild(subBranch);
  }

  body.appendChild(hierarchy);

  const actions = document.createElement("div");
  actions.className = "row-actions";

  const edit = document.createElement("button");
  edit.type = "button";
  edit.className = "icon-btn icon-btn-edit";
  edit.setAttribute("aria-label", `Modifica ${item.name}`);
  edit.innerHTML = EDIT_SVG;
  edit.addEventListener("click", () => onEdit(item));

  const del = document.createElement("button");
  del.type = "button";
  del.className = "icon-btn icon-btn-danger";
  del.setAttribute("aria-label", `Elimina ${item.name}`);
  del.innerHTML = TRASH_SVG;
  del.addEventListener("click", () => {
    triggerHaptic(12);
    onDelete(item);
  });

  actions.append(edit, del);
  li.append(check, body, actions);
  return li;
}

export function renderLists(items, scope, categoryFilter, categories, handlers) {
  const filtered =
    categoryFilter === "all" ? items : items.filter((i) => (i.category || "pantry") === categoryFilter);
  const todo = filtered.filter((i) => !i.checked);
  const done = filtered.filter((i) => i.checked);

  el("todo-count").textContent = String(todo.length);
  el("done-count").textContent = String(done.length);
  el("clear-done-btn").classList.toggle("hidden", items.filter((i) => i.checked).length === 0);

  const todoList = el("todo-list");
  if (todo.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty-state";
    empty.textContent =
      categoryFilter === "all"
        ? "Nessun articolo da prendere. Tocca \"Aggiungi prodotto\" per iniziare."
        : "Nessun articolo da prendere in questa categoria.";
    todoList.replaceChildren(empty);
  } else {
    todoList.replaceChildren(...todo.map((i) => buildRow(i, scope, categories, handlers)));
  }

  el("done-list").replaceChildren(...done.map((i) => buildRow(i, scope, categories, handlers)));
}

export function renderCategoryManager(categories, { onEditCat, onDeleteCat }) {
  const list = el("categories-manage-list");
  if (!list) return;

  list.replaceChildren(
    ...categories.map((cat) => {
      const colorVar = resolveCategoryColor(cat.id || cat.label);
      const li = document.createElement("li");
      li.className = "item-row item-row--manage";
      li.style.setProperty("--cat-color", `var(${colorVar})`);

      const body = document.createElement("div");
      body.className = "item-body";

      const title = document.createElement("div");
      title.className = "item-title";
      title.textContent = cat.label;

      const meta = document.createElement("div");
      meta.className = "item-meta";
      meta.textContent = (cat.subcategories || []).join(", ") || "Nessuna sottocategoria";

      body.append(title, meta);

      const actions = document.createElement("div");
      actions.className = "row-actions";

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "icon-btn icon-btn-edit";
      editBtn.setAttribute("aria-label", `Modifica ${cat.label}`);
      editBtn.innerHTML = EDIT_SVG;
      editBtn.addEventListener("click", () => onEditCat(cat));

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "icon-btn icon-btn-danger";
      delBtn.setAttribute("aria-label", `Elimina ${cat.label}`);
      delBtn.innerHTML = TRASH_SVG;
      delBtn.addEventListener("click", () => {
        triggerHaptic(12);
        onDeleteCat(cat);
      });

      actions.append(editBtn, delBtn);
      li.append(body, actions);
      return li;
    })
  );
}