// packages/eslint-config/next.js
import { FlatCompat } from "@eslint/eslintrc";
import path from "path";
import { fileURLToPath } from "url";

import baseConfig from "./base.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const compat = new FlatCompat({ baseDirectory: __dirname });

/** @type {import("eslint").Linter.Config[]} */
const nextConfig = [
  ...baseConfig,
  ...compat.extends("next/core-web-vitals"),
  {
    files: ["**/*.ts", "**/*.tsx"],
    rules: {
      // ─── Next.js específico ──────────────────────────────────────────
      "@next/next/no-html-link-for-pages": "error",
      "@next/next/no-img-element": "error",
      // Permitir funciones async en Server Actions y page handlers
      "@typescript-eslint/require-await": "off",
      // Next.js usa 'use client' / 'use server' directives como string literals
      "@typescript-eslint/no-unused-expressions": [
        "error",
        { allowShortCircuit: true, allowTernary: true },
      ],
      // React: sin necesidad de importar React en Next.js 13+
      "react/react-in-jsx-scope": "off",
      "react/prop-types": "off",
      // Accesibilidad
      "jsx-a11y/alt-text": "warn",
      "jsx-a11y/aria-props": "warn",
      "jsx-a11y/aria-proptypes": "warn",
      "jsx-a11y/aria-unsupported-elements": "warn",
      "jsx-a11y/role-has-required-aria-props": "warn",
      "jsx-a11y/role-supports-aria-props": "warn",
    },
  },
];

export default nextConfig;
