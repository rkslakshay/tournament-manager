import { test as base } from "@playwright/test";

export { expect, type APIRequestContext, type Locator, type Page } from "@playwright/test";

/** Every test also fails when the Content-Security-Policy refused something the app does. */
export const test = base.extend<{ nothingRefused: void }>({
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
