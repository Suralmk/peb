import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["out/", "**/dist/", "**/node_modules/", "docs/", ".superpowers/"] },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      "no-restricted-syntax": [
        "error",
        { selector: "ExportDefaultDeclaration", message: "Use named exports only." },
      ],
    },
  },
  {
    files: ["src/main/**", "src/preload/**", "tests/**", "*.config.{ts,js}"],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["src/app/**", "src/orb/**", "web/src/**", "web/public/**"],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ["**/*.config.{ts,js}"],
    rules: { "no-restricted-syntax": "off" },
  },
  {
    files: ["**/*.js"],
    ...tseslint.configs.disableTypeChecked,
  },
);
