import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

// core/는 프레임워크·DOM 무관 순수 로직 (AGENTS.md §7.2).
// Node 스크립트와 Web Worker에서 그대로 재사용할 수 있어야 한다.
const coreBoundary = {
  files: ["src/core/**/*.{ts,tsx}"],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            group: ["react", "react/*", "react-dom", "react-dom/*", "next", "next/*"],
            message: "core/는 React·Next.js를 import할 수 없습니다 (AGENTS.md §7.2).",
          },
          {
            group: ["@/ui/*", "@/state/*", "@/worker/*", "@/app/*", "**/ui/**", "**/state/**"],
            message: "core/는 UI·상태·Worker 모듈에 의존할 수 없습니다 (AGENTS.md §7.2).",
          },
        ],
      },
    ],
    "no-restricted-globals": [
      "error",
      ...[
        "window",
        "document",
        "navigator",
        "localStorage",
        "sessionStorage",
        "location",
        "history",
        "self",
        "HTMLElement",
        "Element",
        "Event",
        "requestAnimationFrame",
        "matchMedia",
      ].map((name) => ({
        name,
        message: `core/에서는 브라우저 전역 '${name}'은(는) 사용할 수 없습니다 (AGENTS.md §7.2).`,
      })),
    ],
  },
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  coreBoundary,
  prettier,
  globalIgnores([".claude/**", ".next/**", "out/**", "build/**", "coverage/**", "next-env.d.ts"]),
]);

export default eslintConfig;
