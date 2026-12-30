import { en } from "./en.ts";
import { es } from "./es.ts";

export const bundled: { readonly en: typeof en; readonly es: typeof es } = { en, es };

export type Locale = keyof typeof bundled;
