import { describe, expect, it } from 'vitest';
import { validateBoard } from './validate.js';
import { toViewDocument } from './picture.js';
import { dataLinkFor } from '../triggers.js';
import type { Board, Part, Trigger } from './types.js';

const board = (url: string, part: Part = { as: 'stat', each: 'docs', show: 'name' }, on: Trigger['on'] = { event: 'click', part: 't' }): Board => ({
  variables: { site: { options: { from: 'docs', key: 'id' } }, host: { kind: 'text', default: 'a.example' }, env: { options: ['a.example', 'b.example'] } },
  data: { docs: { from: 'plant', path: '/docs', list: '/value', key: 'id', fields: { name: {}, state: { state: { run: 'ok' } }, href: { at: '/source/href' } } } },
  parts: { t: part },
  layout: { kind: 'grid', items: ['t'] },
  triggers: [{ on, do: [{ action: 'open-link', url }] }],
} as unknown as Board);
const errors = (b: Board) => validateBoard(b).filter(i => !i.hint).map(i => `${i.at}: ${i.message}`);
const rows = [{ id: 'a', name: 'A', source: { href: 'https://a.example/x?y=1&z={{board}}#p' } }, { id: 'b', name: 'B' }];
const draw = (b: Board) => toViewDocument(b, { keysOf: () => ['a', 'b'], rowsOf: () => rows }).triggers;

describe('a link to an address an item holds', () => {
  it('keeps the address of each item as it is, marked as the data’s, and none for an item without one', () => {
    expect(errors(board('{{href}}'))).toEqual([]);
    expect(draw(board('{{ href }}'))).toEqual([{ on: { event: 'click', node: 't/a' }, do: [{ action: 'open-link', url: rows[0]!.source!.href, fromData: true }] }]);
  });

  it('keeps the place of a row’s address until the row is clicked', () => {
    const b = board('{{href}}', { as: 'table', of: 'docs', show: ['name'] });
    expect(errors(b)).toEqual([]);
    expect(draw(b)).toEqual([{ on: { event: 'click', node: 't', row: { 'row.href': '/source/href' } }, do: [{ action: 'open-link', url: '{{row.href}}', fromData: true }] }]);
  });

  it('does not mark a link its author wrote', () => {
    expect(draw(board('https://a.example/{{key}}'))![0]!.do).toEqual([{ action: 'open-link', url: 'https://a.example/a' }]);
  });

  it('is refused on anything but a click, off an item, and for a field there is not', () => {
    expect(errors(board('{{href}}', undefined, { event: 'enter', part: 't', field: 'state', status: 'ok' })).join('\n')).toContain('opens on a click only');
    expect(errors(board('{{href}}', { as: 'stat', of: 'docs[a]', show: 'name' })).join('\n')).toContain('an address an item holds');
    expect(errors(board('{{colour}}')).join('\n')).toContain('"{{colour}}" is not a field of "docs"');
    for (const url of ['{{part}}', '{{board}}', '{{href}}/x', '{{href}}{{name}}', 'http://{{href}}']) expect(errors(board(url)).join('\n'), url).toContain('a link is an https:// address');
  });

  it('a variable the board does not list the values of stays out of a link’s address', () => {
    for (const url of ['{{$site}}', '{{$host}}', 'https://{{$host}}/x', 'https://a.example{{$site}}', 'https://a.example:{{$host}}?q']) expect(errors(board(url)).join('\n'), url).toContain('not the address it goes to');
    for (const url of ['/x/{{$site}}', 'https://a.example/{{$host}}', 'https://a.example?q={{$site}}', 'https://{{$env}}/x']) expect(errors(board(url)), url).toEqual([]);
  });
});

describe('dataLinkFor', () => {
  const origins = ['https://a.example', 'http://localhost:5000', 'http://127.0.0.1', 'http://[::1]:7', 'http://a.example', 'ftp://a.example', 'null'];

  it('opens a whole address at an origin the host names', () => {
    for (const url of ['https://a.example/x?y=1#p', 'http://localhost:5000/d', 'http://127.0.0.1/', 'http://[::1]:7/']) expect(dataLinkFor(url, origins), url).toBe(url);
    expect(dataLinkFor('HTTPS://A.example:443/x', origins)).toBe('https://a.example/x');
  });

  it('opens nothing when the host names no origin', () => {
    for (const none of [undefined, []]) expect(dataLinkFor('https://a.example/', none)).toBeUndefined();
  });

  it('refuses every other address', () => {
    for (const url of [
      'https://b.example/', 'https://a.example.b.example/', 'https://a.example:8443/', `https://${'a.example.'}/`, 'https://b.example\\@a.example/',
      'https://a.example@b.example/', `https://${'user'}@a.example/`, `https://${'user:pw'}@a.example/`, 'https://:pw@a.example/',
      'http://a.example/', 'http://localhost:5001/', 'http://localhost.b.example/', 'http://127.0.0.1.b.example/',
      'javascript:alert(1)', ' java\nscript:alert(1)', 'data:text/html,x', 'blob:https://a.example/1', 'file:///c:/x', 'ftp://a.example/',
      '/x', '//a.example/x', 'a.example/x', '?x', '', '{{row.href}}',
    ]) expect(dataLinkFor(url, origins), url).toBeUndefined();
  });
});
