import { test as base, type Browser } from "@playwright/test";

export { expect, type APIRequestContext, type Locator, type Page } from "@playwright/test";

/**
 * Runs first in every page of a test. WebKit, and any browser with a window, use the clipboard of
 * the computer, with whatever somebody has copied there. So a page does not get it: what the app
 * copies is noted on the page instead (`<html data-copied>`), and nothing can be read. The keys for
 * pasting and copying do nothing, nor does dragging in WebKit, which on Windows carries what is
 * dragged through the clipboard. ESLint refuses all of these too, where it can see them.
 */
function withoutClipboard(browserName: string) {
  Object.defineProperty(navigator, "clipboard", {
    value: {
      writeText: async (text: string) => void (document.documentElement.dataset.copied = text),
    },
  });
  const refuse = (event: Event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  const refused = ["paste", "copy", "cut", ...(browserName === "webkit" ? ["dragstart"] : [])];
  for (const type of refused) window.addEventListener(type, refuse, true);
  window.addEventListener(
    "keydown",
    (event) => {
      const withControl = event.ctrlKey || event.metaKey;
      if (withControl && /^[vcx]$/i.test(event.key)) refuse(event);
      if (/^(Insert|Paste|Copy|Cut)$/.test(event.key)) refuse(event);
      if (event.shiftKey && event.key === "Delete") refuse(event);
    },
    true,
  );
}

function isolated(browser: Browser): Browser {
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async (options) => {
    const context = await newContext(options);
    await context.addInitScript(withoutClipboard, browser.browserType().name());
    return context;
  };
  return browser;
}

/** For tests in which the policy is meant to refuse something. All others use `test`. */
export const testWithRefusals = base.extend<{ nothingLeft: void }, { browser: Browser }>({
  browser: [async ({ browser }, use) => use(isolated(browser)), { scope: "worker" }],
  // A page that a test forgets to close goes on running behind all later ones and slows them down.
  nothingLeft: [
    async ({ browser, context }, use) => {
      await use();
      const left = browser.contexts().filter((other) => other !== context);
      await Promise.all(left.map((other) => other.close()));
    },
    { auto: true },
  ],
});

/** Every test also fails when the Content-Security-Policy refused something the app does. */
export const test = testWithRefusals.extend<{ nothingRefused: void }>({
  nothingRefused: [
    async ({ context }, use) => {
      const refused: string[] = [];
      context.on("console", (message) => {
        if (/content.security.policy/i.test(message.text())) refused.push(message.text());
      });
      // A refused `eval` that a library catches is not in the console.
      await context.addInitScript(() =>
        document.addEventListener("securitypolicyviolation", (event) =>
          console.error("Content Security Policy:", event.violatedDirective, event.blockedURI),
        ),
      );
      await use();
      base.expect(refused).toEqual([]);
    },
    { auto: true },
  ],
});
