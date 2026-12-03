(() => {
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  try {
    const values = JSON.parse(
      sessionStorage.getItem("si:tune-overrides") ?? "null",
    );
    if (values && typeof values === "object") {
      for (const [property, value] of Object.entries(values)) {
        if (/^--(?:unbox|enter|panel-grid)-/.test(property))
          root.style.setProperty(property, String(value));
      }
    }
  } catch {
    // Storage can be unavailable; shipped values still work.
  }
  if (reduced) return;
  // The box-opening intro was removed at the learner's request (Build, #16).
  root.classList.add("enter");
  const clear = () => root.classList.remove("enter");
  addEventListener("keydown", clear, { once: true });
  addEventListener("pointerdown", clear, { once: true });
  addEventListener("DOMContentLoaded", () => {
    const main = document.querySelector("main");
    // Headings are left out: their label tape has its own wipe, which a
    // whole-heading fade would hide.
    const candidates =
      location.pathname.endsWith("index.html") || location.pathname === "/"
        ? [
            document.querySelector(".product-visual"),
            ...document.querySelectorAll(".product-information > :not(h1)"),
            ...document.querySelectorAll(
              "main > section:not(.product-section)",
            ),
          ]
        : [
            ...(main?.querySelectorAll(
              ":scope > article, :scope > div, :scope > section",
            ) ?? []),
          ];
    candidates
      .filter(Boolean)
      .slice(0, 10)
      .forEach((element, index) => {
        element.dataset.enter = "";
        element.style.setProperty("--i", index);
      });
    document
      .querySelectorAll(".starter-notice, .site-footer")
      .forEach((element, index) => {
        element.dataset.enter = "";
        element.style.setProperty(
          "--i",
          Math.min(9, candidates.length + index),
        );
      });
    setTimeout(() => root.classList.remove("enter"), 1600);
  });
})();
