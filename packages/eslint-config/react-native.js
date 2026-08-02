// packages/eslint-config/react-native.js
import baseConfig from "./base.js";

/** @type {import("eslint").Linter.Config[]} */
const reactNativeConfig = [
  ...baseConfig,
  {
    files: ["**/*.ts", "**/*.tsx"],
    rules: {
      // ─── React Native / Expo específico ──────────────────────────────
      // React Native no usa DOM, algunos patterns difieren
      "no-console": ["warn", { allow: ["warn", "error"] }],
      // Expo Router usa file-based routing, los default exports son requeridos
      "import/no-default-export": "off",
      // React: sin necesidad de importar React en RN 17+
      "react/react-in-jsx-scope": "off",
      "react/prop-types": "off",
      // Desactivar reglas de DOM/browser que no aplican a RN
      "@typescript-eslint/no-misused-promises": [
        "error",
        { checksVoidReturn: { attributes: false } },
      ],
      // Permitir require() para assets en React Native (ej. require('./image.png'))
      "@typescript-eslint/no-require-imports": "warn",
      // Evitar imports de librerías web que no funcionan en RN
      "import/no-cycle": ["error", { maxDepth: 3 }],
    },
  },
  {
    // Archivos de configuración de Expo (babel.config.js, metro.config.js, etc.)
    files: ["*.config.js", "*.config.cjs", "*.config.ts"],
    rules: {
      "@typescript-eslint/no-require-imports": "off",
      "no-console": "off",
    },
  },
];

export default reactNativeConfig;
