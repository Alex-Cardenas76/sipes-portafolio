export function enfocarResultados(panel: HTMLElement | null) {
  if (!panel) return;
  panel.focus({ preventScroll: true });
  panel.scrollIntoView({
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    block: "nearest",
  });
}
