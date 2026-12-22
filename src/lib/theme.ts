/** Where an explicit choice of light or dark is kept. Without one, the system decides. */
const KEY = "podium:theme";

/**
 * Runs in <head> before the first paint, so a page never flashes in the wrong theme. Also follows
 * the system, and a choice made in another tab.
 */
export const THEME_SCRIPT = `(function(){var m=matchMedia("(prefers-color-scheme: dark)");function a(){var t;try{t=localStorage.getItem("${KEY}")}catch(e){}document.documentElement.dataset.theme=t==="dark"||t==="light"?t:m.matches?"dark":"light"}a();m.addEventListener("change",a);addEventListener("storage",a)})()`;

/** Where React had to build the page anew, such as after an error, the script did not run. */
export function restoreTheme(): void {
  const root = document.documentElement;
  if (root.dataset.theme) return;
  let chosen: string | null = null;
  try {
    chosen = localStorage.getItem(KEY);
  } catch {
    // Storage is off: the system decides.
  }
  const system = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  root.dataset.theme = chosen === "dark" || chosen === "light" ? chosen : system;
}

/** Switch to the other theme and remember it. */
export function toggleTheme(): void {
  const root = document.documentElement;
  const next = root.dataset.theme === "dark" ? "light" : "dark";
  const apply = () => {
    root.dataset.theme = next;
  };
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // Not kept for the next visit, but it works for this one.
  }
  if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches)
    document.startViewTransition(apply);
  else apply();
}
