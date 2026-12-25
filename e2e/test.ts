import { test as base, type Browser } from "@playwright/test";

export { expect, type APIRequestContext, type Locator, type Page } from "@playwright/test";

/**
 * WebKit, and any browser with a window, use the clipboard of the computer, with whatever somebody
 * has copied there. So no page of a test gets it: what the app copies is noted on the page instead
 * (`<html data-copied>`), and nothing can be read. The paste keys, and dragging
 * in WebKit, go around this; ESLint refuses them.
 */
function withoutClipboard(browser: Browser): Browser {
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async (options) => {
    const context = await newContext(options);
    await context.addInitScript(() =>
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async (text: string) => void (document.documentElement.dataset.copied = text),
        },
      }),
    );
    return context;
  };
  return browser;
}

/** Every test also fails when the Content-Security-Policy refused something the app does. */
export const test = base.extend<{ nothingRefused: void }, { browser: Browser }>({
  browser: [async ({ browser }, use) => use(withoutClipboard(browser)), { scope: "worker" }],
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
