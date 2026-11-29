import { useCallback } from 'react';
import { useAppState } from '../state';
import type { Language } from '../types';
import en from './en.json';
import ptBR from './pt-BR.json';

export type TranslationKey = keyof typeof en;
type Dictionary = Record<TranslationKey, string>;

const dictionaries: Record<Exclude<Language, 'system'>, Dictionary> = { en, 'pt-BR': ptBR };

/** "system" follows the Windows display language (English or Portuguese). */
export function resolveLanguage(language: Language, systemLanguage = navigator.language): Exclude<Language, 'system'> {
  if (language !== 'system') return language;
  return systemLanguage.toLowerCase().startsWith('pt') ? 'pt-BR' : 'en';
}

export function translate(dict: Dictionary, key: TranslationKey, vars?: Record<string, string | number>): string {
  const text = dict[key] ?? en[key] ?? key;
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m));
}

/** A translate function that doesn't depend on the app state. Used by Setup, which has no settings. */
export function createT(language: Language = 'system'): TFunction {
  const dict = dictionaries[resolveLanguage(language)];
  return (key, vars) => translate(dict, key, vars);
}

export type TFunction =(key: TranslationKey, vars?: Record<string, string | number>) => string;

export function useT(): TFunction {
  const language = useAppState((s) => s.settings.language);
  const dict = dictionaries[resolveLanguage(language)];
  return useCallback<TFunction>((key, vars) => translate(dict, key, vars), [dict]);
}

/** BCP 47 tag of the UI language, for number formatting. */
export function useLocale(): string {
  const language = useAppState((s) => s.settings.language);
  return resolveLanguage(language);
}
