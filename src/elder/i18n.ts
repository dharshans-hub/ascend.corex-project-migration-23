import { HINDI } from "./hindi";
import { STRINGS_A } from "./strings-a";
import { STRINGS_B } from "./strings-b";
import { STRINGS_C } from "./strings-c";

export type Lang = "en" | "ta" | "hi" | "kn";

export const LANGS: { code: Lang; label: string; locale: string; name: string }[] = [
  { code: "en", label: "English", locale: "en-IN", name: "English" },
  { code: "ta", label: "தமிழ்", locale: "ta-IN", name: "Tamil" },
  { code: "hi", label: "हिन्दी", locale: "hi-IN", name: "Hindi" },
  { code: "kn", label: "ಕನ್ನಡ", locale: "kn-IN", name: "Kannada" },
];

export function localeOf(lang: Lang): string {
  return LANGS.find((l) => l.code === lang)?.locale ?? "en-IN";
}

const S = { ...STRINGS_A, ...STRINGS_B, ...STRINGS_C };

export type StrKey = keyof typeof S;

const INDEX: Record<Exclude<Lang, "hi">, 0 | 1 | 2> = { en: 0, ta: 1, kn: 2 };

export function tr(lang: Lang, key: StrKey): string {
  return lang === "hi" ? HINDI[key] : S[key][INDEX[lang]];
}
