import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // The assistant-ui registry copies upstream Elements into this isolated directory.
    // Keep application lint rules intact while preserving the generated source.
    files: ["src/components/assistant-ui/elements/**/*.{ts,tsx}"],
    rules: {
      "@next/next/no-img-element": "off",
      "jsx-a11y/alt-text": "off",
      "react-hooks/refs": "off",
      "react-hooks/set-state-in-effect": "off",
    },
  },
  globalIgnores([
    "dist/**",
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "generated/prisma/**", // ignore legacy Prisma generate
    "generated/prisma-postgres/**", // ignore PostgreSQL Prisma generate
    "node_modules",
  ]),
]);

export default eslintConfig;
