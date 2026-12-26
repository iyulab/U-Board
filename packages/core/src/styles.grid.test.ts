/// <reference types="node" />
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { GRID_CSS } from './renderer/grid-board';

const sheet = readFileSync(resolve(process.cwd(), 'styles.css'), 'utf-8');
const squeezed = (css: string) => css.replace(/\s+/g, ' ').trim();

describe('the stylesheet’s grid rules', () => {
  it('are the ones a grid brings itself, so a page that refuses a <style> element lays it out the same', () => {
    expect(squeezed(sheet)).toContain(squeezed(GRID_CSS));
  });
});
