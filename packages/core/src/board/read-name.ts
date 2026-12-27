// How a part names what it shows: a data, one item of it, or a list that item holds.

/** `<data>`, `<data>[<key>]`, or `<data>[<key>].<field>` — the list the item's `field` holds. */
const READ = /^([\w-]+)(?:\[([^\]]+)\](?:\.([\w-]+))?)?$/;

/** What an `of` names — or `undefined` when it is not one. */
export function readNamed(of: string): { data: string; item?: string; field?: string } | undefined {
  const m = READ.exec(of);
  if (!m) return undefined;
  return { data: m[1]!, ...(m[2] !== undefined ? { item: m[2] } : {}), ...(m[3] !== undefined ? { field: m[3] } : {}) };
}
