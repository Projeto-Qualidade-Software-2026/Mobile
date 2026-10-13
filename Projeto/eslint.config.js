// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ["dist/*", "coverage/*"],
  },
  // Arquitetura: telas, componentes e sessao so falam com o back por "@/api" (src/api/index.ts).
  // Montar URL, chamar fetch ou importar o mock direto quebra o contrato e fica fora dos testes.
  {
    files: ["src/app/**", "src/components/**", "src/lib/**", "src/sessao/**"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [{
          group: ["@/api/*", "**/api/*"],
          message: "Importe de '@/api' (ponto unico de entrada), nao de arquivos internos de src/api.",
        }],
      }],
      "no-restricted-globals": ["error", {
        name: "fetch",
        message: "Requisicoes HTTP ficam em src/api (transporte-http.ts). Use as funcoes de '@/api'.",
      }],
    },
  },
]);
