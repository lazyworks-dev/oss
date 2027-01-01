export const sdk = "./node_modules/.cache/tsrs-sdk";
export const editorSettings = ".vscode/settings.json";
export const languageService = "@effect/language-service";
export const versions = {
  tsrs: "7.1.0",
  "@effect/tsgo": "0.81.1",
  effect: "4.2.3",
} as const;

export interface EditorSettings {
  "js/ts.experimental.useTsgo"?: boolean;
  "js/ts.tsdk.path"?: string;
  "js/ts.tsdk.additionalLocations"?: string[];
  "js/ts.tsdk.promptToUseWorkspaceVersion"?: boolean;
}
