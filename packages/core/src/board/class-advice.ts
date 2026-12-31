// What a board's class words could say better: a word nothing answers for, and the same words written again and again.

import { TONES } from '../tones.js';
import { CLASS_COLOURS, unknownWords, type StatusLooks } from '../elements/class-css.js';
import { classWords, expandLook, isOwnClass, splitWords, type Looks } from '../elements/classes.js';
import type { BoardFinding } from './check.js';
import type { Board } from './types.js';

/** From how many words, and how many places, the same words are worth a name. */
const LOOK_WORDS = 4;
const LOOK_PLACES = 3;

/**
 * Advice on a board that passed the check: class words that draw nothing — misspelt, or a colour the skin does not name — and words written
 * together in several places, which `skin.looks` could name once. An element with no word of the vocabulary is left alone: its classes are its own.
 */
export async function classAdvice(board: Board): Promise<BoardFinding[]> {
  const looks: Looks = board.board?.skin?.looks ?? {};
  const statuses: StatusLooks = {
    ...Object.fromEntries(TONES.map(tone => [tone, { tone }])),
    ...Object.fromEntries(Object.entries(board.statuses ?? {}).map(([name, s]) => [name, { tone: s.tone }])),
  };
  const context = { looks, statuses };
  const advice: BoardFinding[] = [];
  const colours = [...CLASS_COLOURS, ...Object.keys(statuses)];
  const say = (path: string, words: string[]) => {
    if (words.length === 0) return;
    const coloured = words.some(word => /(?:^|:)(?:text|bg|border|fill|stroke|from|to|via|ring)-[a-z]+(?:-\d+)?(?:\/\d+)?$/.test(word));
    advice.push({
      path,
      message: `${words.map(w => `"${w}"`).join(', ')} draw${words.length === 1 ? 's' : ''} nothing — not a class word, a look or a class of its own "style"${coloured ? `; colours are ${colours.join(' · ')}, or a value: text-[#8a2be2]` : ''}`,
    });
  };

  for (const [name, words] of Object.entries(looks)) say(`/board/skin/looks/${name}`, await unknownWords(expandLook(name, looks).filter(w => splitWords(words).includes(w)), context));

  const written = new Map<string, { path: string; places: number }>();
  for (const [name, element] of Object.entries(board.elements ?? {})) {
    if (element.template === undefined) continue;
    const { words, lists } = classWords(element.template);
    const theirs = words.filter(word => !isOwnClass(word, element.style));
    const unknown = await unknownWords(theirs, context);
    if (unknown.length === theirs.length) continue;
    say(`/elements/${name}/template`, unknown);
    for (const list of lists) {
      const key = splitWords(list).sort().join(' ');
      if (splitWords(key).length < LOOK_WORDS) continue;
      const seen = written.get(key);
      if (seen) seen.places++;
      else written.set(key, { path: `/elements/${name}/template`, places: 1 });
    }
  }
  for (const [words, { path, places }] of written) {
    if (places >= LOOK_PLACES) advice.push({ path, message: `the same class words in ${places} places — name them once: "board": { "skin": { "looks": { "<name>": "${words}" } } }, then class="<name>"` });
  }
  return advice;
}
