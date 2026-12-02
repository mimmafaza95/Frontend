let tooltipEl = null;

function hideTooltip() {
  if (tooltipEl) {
    tooltipEl.remove();
    tooltipEl = null;
  }
}

function showTooltip(e) {
  const el = e.currentTarget;
  const value = el.__tooltipValue;
  if (!value || (Array.isArray(value) && !value.length)) return;
  hideTooltip();

  const tip = document.createElement("div");
  tip.className =
    "fixed px-2 py-1 text-[10px] text-white bg-gray-900 dark:bg-[#333] rounded shadow-lg z-[10010] w-max max-w-[200px] max-h-40 overflow-y-auto leading-relaxed pointer-events-none";
  tip.textContent = Array.isArray(value) ? value.join(", ") : String(value);
  document.body.appendChild(tip);
  tooltipEl = tip;

  // Posisi: di bawah elemen, di-clamp ke viewport agar tidak terpotong section lain
  const r = el.getBoundingClientRect();
  const tw = tip.offsetWidth;
  const th = tip.offsetHeight;
  let left = r.left + r.width / 2 - tw / 2;
  left = Math.max(8, Math.min(left, window.innerWidth - tw - 8));
  let top = r.bottom + 6;
  if (top + th > window.innerHeight - 8) top = r.top - th - 6;
  tip.style.left = `${left}px`;
  tip.style.top = `${top}px`;
}

export default {
  mounted(el, binding) {
    const value = binding.value;
    if (!value || (Array.isArray(value) && !value.length)) return;
    el.__tooltipValue = value;
    el.addEventListener("mouseenter", showTooltip);
    el.addEventListener("mouseleave", hideTooltip);
    el.addEventListener("mousedown", hideTooltip);
  },
  updated(el, binding) {
    el.__tooltipValue = binding.value;
  },
  unmounted(el) {
    el.removeEventListener("mouseenter", showTooltip);
    el.removeEventListener("mouseleave", hideTooltip);
    el.removeEventListener("mousedown", hideTooltip);
    hideTooltip();
  },
};
