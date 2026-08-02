// apps/web-admin/eslint.config.mjs
import nextConfig from "@delivery/eslint-config/next";

/** @type {import("eslint").Linter.Config[]} */
export default [
  ...nextConfig,
  {
    rules: {
      // Personalizaciones específicas de web-admin aquí
    },
  },
];
