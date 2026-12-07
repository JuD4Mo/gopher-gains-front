import { Injectable, Pipe, inject, type PipeTransform } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { TitleStrategy, type RouterStateSnapshot } from '@angular/router';
import { ES } from './es';

export type Lang = 'en' | 'es';
const KEY = 'gg_lang';

/** The person's choice, else the device's language. Fixed while the app runs: changing it reloads. */
function initial(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'en' || saved === 'es') return saved;
  } catch { /* private mode */ }
  return navigator.language?.toLowerCase().startsWith('es') ? 'es' : 'en';
}

export const lang: Lang = initial();
/** For dates and numbers. */
export const locale = lang === 'es' ? 'es' : 'en-US';
document.documentElement.lang = lang;

type Params = Record<string, string | number>;

/**
 * The text in the person's language. The English text is the key, so a
 * missing translation shows English instead of breaking. {name} marks a value.
 */
export function t(text: string, params?: Params): string {
  const out = lang === 'es' ? (ES[text] ?? text) : text;
  return params ? out.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m)) : out;
}

/** t() with the singular when n is 1: plural(n, '{n} set', '{n} sets'). */
export function plural(n: number, one: string, many: string): string {
  return t(n === 1 ? one : many, { n });
}

/** Saves the choice and opens the app again in that language. */
export function setLang(next: Lang): void {
  if (next === lang) return;
  try { localStorage.setItem(KEY, next); } catch { /* private mode */ }
  location.reload();
}

/** {{ 'Start workout' | t }} or {{ 'Set {n}' | t: { n: 3 } }}. */
@Pipe({ name: 't' })
export class TPipe implements PipeTransform {
  transform(text: string, params?: Params): string { return t(text, params); }
}

/** The browser tab shows the page's title in the person's language. */
@Injectable({ providedIn: 'root' })
export class TranslatedTitle extends TitleStrategy {
  private readonly title = inject(Title);
  override updateTitle(state: RouterStateSnapshot): void {
    const own = this.buildTitle(state);
    this.title.setTitle(own ? t(own) : 'Gopher Gains');
  }
}
