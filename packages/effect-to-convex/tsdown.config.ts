import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts", "src/codegen.ts", "src/cli.ts"],
  tsconfig: "./tsconfig.build.json",
  format: "esm",
  platform: "neutral",
  deps: { neverBundle: [/^node:/] },
  target: "es2023",
  fixedExtension: false,
  hash: false,
  clean: true,
  dts: { generator: "oxc", entry: ["src/index.ts", "src/codegen.ts"] },
});
