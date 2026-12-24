import { play, still } from "./motion";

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

/**
 * Switch to the other theme and remember it. The new one opens like a circle from `from`, the button
 * that was pressed, where the browser can and the person has not asked for less motion.
 */
export function toggleTheme(from: Element): void {
  const root = document.documentElement;
  // Decided when it happens: the browser may call this later, after a second press.
  const apply = () => {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Not kept for the next visit, but it works for this one.
    }
  };
  if (!document.startViewTransition || still()) return apply();
  const { left, top, width, height } = from.getBoundingClientRect();
  const [x, y] = [left + width / 2, top + height / 2];
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  root.dataset.switching = "";
  const change = document.startViewTransition(apply);
  change.ready
    .then(() =>
      play(
        root,
        [
          { clipPath: `circle(0 at ${x}px ${y}px)` },
          { clipPath: `circle(${radius}px at ${x}px ${y}px)` },
        ],
        {
          duration: 640,
          easing: "cubic-bezier(0.6, 0, 0.2, 1)",
          pseudoElement: "::view-transition-new(root)",
        },
      ),
    )
    // Pressed again before it was done, or the tab is hidden: the theme has changed all the same.
    .catch(() => undefined);
  void change.finished.finally(() => delete root.dataset.switching);
}
