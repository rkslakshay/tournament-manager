import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";
import prettier from "eslint-config-prettier";

const __dirname = dirname(fileURLToPath(import.meta.url));
const compat = new FlatCompat({ baseDirectory: __dirname });

const config = [
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      ".next-e2e/**",
      "coverage/**",
      "playwright-report/**",
      "test-results/**",
      "next-env.d.ts",
      "src/generated/**",
    ],
  },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  {
    files: ["src/engine/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "next",
                "next/*",
                "react",
                "@prisma/*",
                "@/server/*",
                "@/app/*",
                "node:*",
                "fs",
                "crypto",
              ],
              message: "The engine must stay pure: no framework, DB or I/O imports.",
            },
          ],
        },
      ],
      "no-restricted-properties": [
        "error",
        { object: "Date", property: "now", message: "Engine is pure: inject time instead." },
        {
          object: "Math",
          property: "random",
          message: "Engine is pure: use the seeded PRNG in random.ts.",
        },
      ],
    },
  },
  {
    // The clipboard of the computer holds what somebody copied: passwords, letters. See e2e/test.ts.
    files: ["e2e/**/*.ts", "scripts/**/*.mjs"],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...[
          "Literal[value=/clipboard-read|\\+(v|insert)$/i]",
          "Identifier[name=/^(readText|execCommand|grantPermissions|dragTo|dragAndDrop)$/]",
        ].map((selector) => ({ selector, message: "Tests must not touch the real clipboard." })),
      ],
    },
  },
  {
    files: ["e2e/**/*.spec.ts", "e2e/helpers.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          name: "@playwright/test",
          message: "Use ./test: its pages are kept away from the clipboard.",
        },
      ],
    },
  },
  prettier,
];

export default config;
