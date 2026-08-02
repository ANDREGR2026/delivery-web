// apps/app-client/eslint.config.mjs
import rnConfig from "@delivery/eslint-config/react-native";

/** @type {import("eslint").Linter.Config[]} */
export default [
  ...rnConfig,
  {
    rules: {
      // Personalizaciones específicas de app-client aquí
    },
  },
];
