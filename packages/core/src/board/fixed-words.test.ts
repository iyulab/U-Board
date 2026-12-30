import { describe, expect, it } from 'vitest';
import { checkBoard } from './check.js';

const plan = (shapes: unknown, boxes: Record<string, unknown> = {}) => ({
  data: { machines: { from: 'mes', path: '/machines', list: '/value', key: 'id', fields: { name: {}, line: {} } } },
  parts: { m: { as: 'label', each: 'machines', title: '{{name}}' } },
  layout: { kind: 'canvas', size: [1600, 900], shapes, place: { m: { flow: { cell: [100, 60], columns: 4 }, by: 'line', boxes: { columns: 1, ...boxes } } } },
});
const advice = (board: unknown) => {
  const { issues, advice } = checkBoard(board);
  expect(issues).toEqual([]);
  return advice.map(a => [a.path, a.message]);
};

describe('words that read no field', () => {
  it('says that a field in the label of a box of items is drawn as written, and lets {{key}} be', () => {
    expect(advice(plan({}, { label: 'Line {{key}}' }))).toEqual([]);
    expect(advice(plan({}, { label: '{{key}} · {{name}} OEE {{oee}}%' }))).toEqual([['/layout/place/m/boxes/label', expect.stringMatching(/^\{\{name\}\}, \{\{oee\}\} are drawn as written: /)]]);
  });

  it('says the same of a shape', () => {
    expect(advice(plan({ t: { text: '{{name}}', at: [900, 40] } }))).toEqual([['/layout/shapes/t/text', expect.stringContaining("a shape's text is fixed words")]]);
  });
});

describe('boxes written as two corners', () => {
  it('gives the box as it is written when every box reads as corners and one reaches past the canvas', () => {
    expect(advice(plan({ a: { box: [32, 140, 300, 402] }, b: { box: [896, 140, 1164, 402] } }))).toEqual([['/layout/shapes/b/box', expect.stringContaining('[896,140,268,262]')]]);
  });

  it('says nothing of boxes that fit, nor where one is no pair of corners', () => {
    expect(advice(plan({ a: { box: [32, 140, 300, 402] } }))).toEqual([]);
    expect(advice(plan({ a: { box: [1500, 20, 200, 60] }, b: { box: [896, 140, 1164, 402] } }))).toEqual([]);
  });
});
