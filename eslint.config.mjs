import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,

  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",

    // Playwright generated artifacts
    "playwright-report/**",
    "test-results/**",

    // Cloudflare / OpenNext generated files
    ".open-next/**",
    ".wrangler/**",
    ".dev.vars",
    "worker-configuration.d.ts",
  ]),
]);

export default eslintConfig;
