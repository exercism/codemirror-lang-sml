import { parser } from "./syntax.grammar";
import { LRLanguage, LanguageSupport } from "@codemirror/language";

export const smlLanguage = LRLanguage.define({ name: "sml", parser });

export function sml() {
  return new LanguageSupport(smlLanguage);
}
