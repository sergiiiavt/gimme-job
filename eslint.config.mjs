import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // PublicSite synchronizes its capability mode with the server auth state while keeping the
  // canonical content URL unchanged. This is an intentional external-session synchronization.
  {
    files: ["app/public-site.tsx"],
    rules: { "react-hooks/set-state-in-effect": "off" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "**/.venv/**",
    "next-env.d.ts",
    // Generated output and local state. Agent worktrees under .claude/ are full repository
    // copies with their own dist bundles; linting them multiplies local lint time.
    ".claude/**",
    "**/dist/**",
    "coverage/**",
    ".wrangler/**",
    ".vinext/**",
    ".sites-runtime/**",
    "work/**",
    "artifacts/**",
  ]),
]);

export default eslintConfig;
