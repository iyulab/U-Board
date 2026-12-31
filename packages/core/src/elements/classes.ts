// The class words of a template: which of them are the utility vocabulary's (`flex` · `text-xs` · `stale:line-through`), which are a look the
// skin names, and which are the element's own. Read without the compiler (`class-css.ts`), so the check and the picture know it at no cost.

import { checkStyle } from './markup-policy.js';
import { has, matchesOf, replaceEvery } from '../portable.js';

/** The looks a skin names: a word to the class words it stands for. */
export type Looks = Readonly<Record<string, string>>;

/** The prop — and the field of a list's item — that says which status a thing is in, by name. No hole can be called this. */
export const STATUS_PROP = 'status-name';

const HOLE = /\{\{[^{}]*\}\}/g;
/** Stands in for a value inside a class: the word it is part of is known only when it is drawn. */
const VALUE = '\u0000';

/** The words of every `class` in the markup, once each, and those a value is written into (`bg-{{colour}}`) — which name no class here. */
export function classWords(template: string): { words: string[]; built: string[]; lists: string[] } {
  const words = new Set<string>();
  const built = new Set<string>();
  const lists: string[] = [];
  // a section only wraps words; a value is one, or a piece of one
  const text = template.replace(HOLE, hole => (/^\{\{\s*[#^/!]/.test(hole) ? ' ' : VALUE));
  for (const m of matchesOf(text, /\sclass\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    const found = splitWords(m[1] ?? m[2] ?? '');
    for (const word of found) {
      if (!word.includes(VALUE)) words.add(word);
      else if (word !== VALUE) built.add(replaceEvery(word, VALUE, '{{…}}'));
    }
    lists.push(found.filter(word => !word.includes(VALUE)).join(' '));
  }
  return { words: [...words], built: [...built], lists };
}

export function splitWords(text: string): string[] {
  return text.split(/\s+/).filter(word => word !== '');
}

/** Whether the element's own CSS writes a rule for the class: it is then the element's, whatever the vocabulary calls by that name. */
export function isOwnClass(word: string, style: string | undefined): boolean {
  if (!style) return false;
  const escaped = word.replace(/[^\w-]/g, ch => `\\${ch}`);
  let at = -1;
  while ((at = style.indexOf(`.${escaped}`, at + 1)) >= 0) {
    const next = style[at + 1 + escaped.length];
    if (next === undefined || !/[\w\\-]/.test(next)) return true;
  }
  return false;
}

/** The words the vocabulary may answer for: written in the template, not the element's own, and loading nothing the policy refuses. */
export function utilityWords(element: { template?: string; style?: string }): string[] {
  return classWords(element.template ?? '').words.filter(word => !isOwnClass(word, element.style) && checkStyle(word, []).length === 0);
}

/** A word written out: a look as its words, and theirs. A look that comes back to itself stops there. */
export function expandLook(word: string, looks: Looks | undefined, seen: readonly string[] = []): string[] {
  const look = looks !== undefined && has(looks, word) ? looks[word] : undefined;
  if (typeof look !== 'string') return [word];
  if (seen.includes(word)) return [];
  return splitWords(look).flatMap(w => expandLook(w, looks, [...seen, word]));
}

/** Whether the element is drawn by the status it is in: a colour called `tone`, a word for one status only (`stale:…`), or `var(--tone)` in CSS that does not set it itself. */
export function drawsStatus(element: { template?: string; style?: string }, looks: Looks | undefined, statuses: readonly string[]): boolean {
  const css = `${element.style ?? ''}\n${element.template ?? ''}`;
  if (/var\(\s*--tone\b/.test(css) && !/--tone\s*:/.test(css)) return true;
  return utilityWords(element).some(word => expandLook(word, looks).some(w => toneWord(w) || statuses.some(name => w.startsWith(`${name}:`))));
}

/** The status a word colours by its name — `bg-held`, `text-down/60` — wherever the element is, as a legend does. */
export function namedStatus(word: string, statuses: readonly string[]): string | undefined {
  const colour = /(?:^|:)(?:text|bg|border)-([^:/]+)(?:\/[^:]*)?$/.exec(word)?.[1];
  return colour !== undefined && statuses.includes(colour) ? colour : undefined;
}

/** Whether a word of the element colours by a status's name: it is told the statuses, though it is in none itself. */
export function namesStatus(element: { template?: string; style?: string }, looks: Looks | undefined, statuses: readonly string[]): boolean {
  return utilityWords(element).some(word => expandLook(word, looks).some(w => statuses.some(name => w.split('/')[0]!.endsWith(`-${name}`))));
}

/** A word that colours with the status's tone: `text-tone`, `bg-tone/10`. */
export function toneWord(word: string): boolean {
  return /(^|[:-])tone(\/|$)|var\(--tone\)/.test(word);
}

/**
 * The field that says which status a thing is in: the one `named`, else the only one of `shown` with a state, else the only one it has. Several:
 * `undefined`, and the names — the author says which.
 */
export function statusField(named: string | undefined, shown: readonly string[], all: readonly string[]): { field?: string; among: readonly string[] } {
  if (named !== undefined) return { field: named, among: all };
  const among = shown.length > 0 ? shown : all;
  if (among.length === 1) return { field: among[0]!, among };
  const usual = among.filter(name => name === 'status' || name === 'state');
  return usual.length === 1 ? { field: usual[0]!, among } : { among };
}
