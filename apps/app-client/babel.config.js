// apps/app-client/babel.config.js
module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
    plugins: [
      // Alias de módulo: @/* → ./src/*
      [
        "module-resolver",
        {
          root:  ["./"],
          alias: { "@": "./src" },
          extensions: [".ios.js", ".android.js", ".js", ".jsx", ".ts", ".tsx", ".json"],
        },
      ],
      // Soporte de Expo Router (file-based routing)
      "expo-router/babel",
      // Reanimated debe ir siempre ÚLTIMO
      "react-native-reanimated/plugin",
    ],
  };
};
