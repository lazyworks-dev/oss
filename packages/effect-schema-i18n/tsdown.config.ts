import { defineConfig } from "tsdown";

import manifest from "./package.json" with { type: "json" };

const entry = Object.keys(manifest.exports).map((name) =>
  name === "." ? "src/index.ts" : "src/" + name.slice(2) + ".ts",
);

export default defineConfig({
  entry,
  deps: { neverBundle: ["@lazyworks-dev/effect-schema-i18n", "react"] },
  outputOptions: {
    banner: (chunk) => (chunk.fileName === "react.js" ? '"use client";' : ""),
  },
  tsconfig: "./tsconfig.build.json",
  format: "esm",
  platform: "neutral",
  target: "es2022",
  fixedExtension: false,
  hash: false,
  clean: true,
  dts: { generator: "oxc" },
});
