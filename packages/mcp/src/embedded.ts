// A file written into a board — a font, a picture, as a `data:` address — is hundreds of thousands of letters an assistant can do nothing
// with. What is read is given with a mark in its place, and what is written back has the mark turned into what it stands for.

/** The shortest embedded file left out of an answer: a small icon's address costs little and may be read. */
const LEAST = 1000;

const BASE64_FILE = new RegExp(`data:([\\w.+-]+/[\\w.+-]+)(?:;[\\w.+-]+=[^;,"'\\s)]+)*;base64,[A-Za-z0-9+/_=%-]{${LEAST},}`, 'g');
const MARK = /\[\[left out: [^[\]]*? #([0-9a-z]+-\d+)\]\]/g;

/** A name for a text: the same text, the same name (FNV-1a and the length — it tells the few files of one board apart). */
function nameOf(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return `${hash.toString(36)}-${text.length}`;
}

const markOf = (type: string, text: string) => `[[left out: ${type}, ${text.length} characters #${nameOf(text)}]]`;

/** Every embedded file in one string, replaced by what `put` gives for it. */
function eachFile(text: string, put: (type: string, file: string) => string): string {
  // An address that is not base64 (a drawing written out) ends with its string; inside a longer text its end is not known, and it stays.
  const whole = /^data:([\w.+-]+\/[\w.+-]+)[^,]*,/.exec(text);
  if (whole && text.length >= LEAST && !/;base64,/.test(whole[0])) return put(whole[1]!, text);
  return text.length < LEAST ? text : text.replace(BASE64_FILE, (file, type: string) => put(type, file));
}

function mapStrings(value: unknown, of: (text: string) => string): unknown {
  if (typeof value === 'string') return of(value);
  if (Array.isArray(value)) return value.map(item => mapStrings(item, of));
  if (typeof value === 'object' && value !== null) return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, mapStrings(item, of)]));
  return value;
}

/** `value` with a mark in the place of each file embedded in it, and how many there were. */
export function withoutFiles<T>(value: T): { value: T; leftOut: number } {
  let leftOut = 0;
  const short = mapStrings(value, text => eachFile(text, (type, file) => ((leftOut += 1), markOf(type, file)))) as T;
  return { value: leftOut === 0 ? value : short, leftOut };
}

/** What is said beside an answer files were left out of. */
export const LEFT_OUT_NOTE =
  'a [[left out: …]] stands for a file embedded there (a font, a picture): leave it as it is — sent back in a change it is the file again. get_board with the pointer of that very string gives it whole.';

/** `value` with every mark in it turned back into the file of `board` it stands for. Refuses a mark that stands for none, so a file is never
 *  replaced by the words that stood for it. */
export function withFiles<T>(value: T, board: unknown): T {
  let files: Map<string, string> | undefined;
  const fileNamed = (name: string, mark: string): string => {
    if (files === undefined) {
      const found = new Map<string, string>();
      mapStrings(board, text => eachFile(text, (_, file) => (found.set(nameOf(file), file), file)));
      files = found;
    }
    const file = files.get(name);
    if (file === undefined) throw new Error(`${mark} stands for a file this board does not hold — nothing was saved. Copy the mark exactly as get_board gives it, or write the address itself`);
    return file;
  };
  return mapStrings(value, text => (text.includes('[[left out: ') ? text.replace(MARK, (mark, name: string) => fileNamed(name, mark)) : text)) as T;
}
