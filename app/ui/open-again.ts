/**
 * Written into every page as it is, so it must not use anything from outside itself.
 *
 * When the signal drops while a page's scripts are on their way, the page looks ready
 * but answers no tap, or goes blank. This opens it again once the signal is back.
 */
export function openAgain() {
  const REST = 30_000;
  const works = () => "__VINEXT_HYDRATED_AT" in window && document.getElementById("main") !== null;
  let watching = false;

  const again = () => {
    if (works()) {
      watching = false;
      return;
    }
    // Never more than once in half a minute, so that a page that cannot work does not flicker.
    const rest = Number(sessionStorage.getItem("bodh:opened-again") ?? 0) + REST - Date.now();
    if (document.readyState !== "complete" || rest > 0) {
      setTimeout(again, Math.max(1_000, rest));
      return;
    }
    fetch(location.href, { cache: "no-store" }).then(() => {
      if (works()) return again();
      sessionStorage.setItem("bodh:opened-again", String(Date.now()));
      location.reload();
    }, () => setTimeout(again, 1_500));
  };

  const watch = () => {
    if (watching) return;
    watching = true;
    setTimeout(again, 3_000);
  };
  window.addEventListener("unhandledrejection", watch);
  window.addEventListener("error", ({ target }) => {
    if (target === window || (target instanceof HTMLLinkElement && target.rel === "modulepreload")) watch();
  }, true);
}
