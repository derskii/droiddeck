import { en, type TranslationDict } from './en';
import { ru } from './ru';
import type { Locale } from '../types';

export const dictionaries: Record<Locale, TranslationDict> = {
  en,
  ru
};

export function getDictionary(locale: Locale): TranslationDict {
  return dictionaries[locale] ?? en;
}

export type { TranslationDict };
