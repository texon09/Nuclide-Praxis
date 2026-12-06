import tseslint from "typescript-eslint";

export default [
  { ignores: ["dist/**", ".npm-cache/**"] },
  ...tseslint.configs.recommended,
];
