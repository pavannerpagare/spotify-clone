// Modal helper: centered popup with a title, body content, and buttons.
// Used instead of browser prompt()/confirm() dialogs.

export function openModal({ title, body, fields = [], actions = [] }) {
  const overlay = document.createElement("div");
  overlay.className = "modal-overlay";

  const modal = document.createElement("div");
  modal.className = "modal";

  const titleEl = document.createElement("h3");
  titleEl.className = "modal-title";
  titleEl.textContent = title;
  modal.appendChild(titleEl);

  if (body) {
    const bodyEl = document.createElement("p");
    bodyEl.className = "modal-body";
    bodyEl.textContent = body;
    modal.appendChild(bodyEl);
  }

  const fieldRefs = {};
  for (const field of fields) {
    const input = document.createElement("input");
    input.type = field.type || "text";
    input.className = "modal-input";
    input.placeholder = field.placeholder || "";
    input.value = field.value || "";
    if (field.type === "password") input.autocomplete = "new-password";
    modal.appendChild(input);
    fieldRefs[field.name] = input;
  }

  const actionsEl = document.createElement("div");
  actionsEl.className = "modal-actions";

  function close(result) {
    overlay.remove();
    document.removeEventListener("keydown", onKey);
    document.body.style.overflow = "";
    if (result) result(fieldRefs);
  }

  for (const action of actions) {
    const btn = document.createElement("button");
    btn.className = `modal-btn modal-btn-${action.style || "primary"}`;
    btn.textContent = action.label;
    btn.addEventListener("click", () => {
      if (action.onClick) action.onClick(fieldRefs, close);
      else close(null);
    });
    actionsEl.appendChild(btn);
  }

  modal.appendChild(actionsEl);
  overlay.appendChild(modal);
  document.body.appendChild(overlay);
  document.body.style.overflow = "hidden";

  const firstInput = modal.querySelector(".modal-input");
  if (firstInput) firstInput.focus();

  function onKey(e) {
    if (e.key === "Escape") close(null);
  }
  document.addEventListener("keydown", onKey);

  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) close(null);
  });

  return { close };
}
