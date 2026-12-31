import { describe, expect, it } from 'vitest';
import { classWords, drawsStatus, expandLook, isOwnClass, namesStatus, statusField, utilityWords } from './classes.js';
import { classCss, unknownWords } from './class-css.js';

const statuses = { ok: { tone: 'ok' as const }, held: { tone: 'idle' as const, emphasis: 'strike' as const }, down: { tone: 'alarm' as const, emphasis: 'blink' as const } };

describe('the class words of a template', () => {
  it('are read through sections, and a word built from a value is told apart', () => {
    expect(classWords(`<b class="flex {{#hot}}font-bold{{/hot}} {{state}} bg-{{colour}}"></b><i class='p-2'></i>`)).toEqual({
      words: ['flex', 'font-bold', 'p-2'], built: ['bg-{{…}}'], lists: ['flex font-bold', 'p-2'],
    });
  });

  it('are the element’s own where its CSS writes a rule for them', () => {
    expect(isOwnClass('grid', '.grid{display:block}')).toBe(true);
    expect(isOwnClass('grid', '.grid-2{display:block}')).toBe(false);
    expect(isOwnClass('w-1/2', '.w-1\\/2{width:1px}')).toBe(true);
    expect(utilityWords({ template: '<b class="grid flex"></b>', style: '.grid{color:red}' })).toEqual(['flex']);
  });

  it('never carry an address', async () => {
    const element = { template: '<b class="flex bg-[url(https://elsewhere.example/a.png)]"></b>' };
    expect(utilityWords(element)).toEqual(['flex']);
    expect(await classCss(element, {})).not.toContain('elsewhere');
  });

  it('a look stands for its words, and one that comes back to itself stops', () => {
    expect(expandLook('a', { a: 'p-1 b', b: 'flex a' })).toEqual(['p-1', 'flex']);
  });
});

describe('an element drawn by its status', () => {
  it('says so with tone, with a word for one status, through a look, or in its CSS', () => {
    const names = Object.keys(statuses);
    expect(drawsStatus({ template: '<b class="text-tone/80"></b>' }, undefined, names)).toBe(true);
    expect(drawsStatus({ template: '<b class="held:line-through"></b>' }, undefined, names)).toBe(true);
    expect(drawsStatus({ template: '<b class="figure"></b>' }, { figure: 'text-tone' }, names)).toBe(true);
    expect(drawsStatus({ template: '<b></b>', style: 'b{color:var(--tone)}' }, undefined, names)).toBe(true);
    // a variable of that name the element sets itself is its own
    expect(drawsStatus({ template: '<b class="x"></b>', style: '.x{--tone:red;color:var(--tone)}' }, undefined, names)).toBe(false);
    expect(drawsStatus({ template: '<b class="tone flex hover:flex"></b>', style: '.tone{color:red}' }, undefined, names)).toBe(false);
  });

  it('takes the field named, the only one shown, the only one there is, or the one called state — never a guess', () => {
    expect(statusField('flow', ['level'], ['level', 'flow']).field).toBe('flow');
    expect(statusField(undefined, ['level'], ['level', 'flow']).field).toBe('level');
    expect(statusField(undefined, [], ['flow']).field).toBe('flow');
    expect(statusField(undefined, ['level', 'state'], []).field).toBe('state');
    expect(statusField(undefined, ['level', 'flow'], []).field).toBeUndefined();
  });
});

describe('the CSS of class words', () => {
  it('is none for an element that uses none', async () => {
    expect(await classCss({ template: '<b class="bed"></b>' }, {})).toBe('');
  });

  it('draws in the skin’s colours, with the opacity a word gives, and in pixels', async () => {
    const css = await classCss({ template: '<b class="text-muted bg-tone/10 p-4 font-mono"></b>' }, { statuses });
    expect(css).toContain('var(--u-widget-text-secondary)');
    expect(css).toMatch(/background-color:color-mix\(in srgb, ?var\(--tone\) calc\(0\.1 \* 100%\), ?transparent\)/);
    expect(css).toContain('padding:16px');
    expect(css).toContain('var(--u-widget-font-mono)');
    expect(css).not.toMatch(/\drem/);
  });

  it('keeps a word for one status to that status, and gives the tone its emphasis', async () => {
    const css = await classCss({ template: '<b class="figure down:font-bold"></b>' }, { looks: { figure: 'text-tone text-3xl' }, statuses });
    expect(css).toMatch(/\[data-ub-status="down"\]\.down\\:font-bold\{font-weight:700;?\}/);
    expect(css).toContain('[data-ub-status="held"]{--tone:var(--u-widget-tone-idle)}');
    expect(css).toContain('[data-ub-status="held"]:is(.figure){text-decoration:line-through}');
    expect(css).toContain('prefers-reduced-motion');
  });

  it('colours by a status’s name as a thing in that status is drawn', async () => {
    const element = { template: '<i class="bg-held"></i>' };
    expect(namesStatus(element, undefined, ['held'])).toBe(true);
    expect(namesStatus({ template: '<i class="bg-ink"></i>' }, undefined, ['held'])).toBe(false);
    const css = await classCss(element, { statuses: { held: { tone: 'watch', emphasis: 'hatch' } } });
    expect(css).toContain('var(--u-widget-tone-watch)');
    expect(css).toMatch(/\.bg-held\{--tone:var\(--u-widget-tone-watch\);background-image:repeating-linear-gradient/);
  });

  it('takes a repeating gradient for a picture, not a colour', async () => {
    const css = await classCss({ template: '<i class="bg-[repeating-linear-gradient(0deg,#000_0_2px,#fff_2px_9px)]"></i>' }, {});
    expect(css).toContain('background-image:repeating-linear-gradient(0deg,#000 0 2px,#fff 2px 9px)');
  });

  it('knows the words nothing answers for', async () => {
    expect(await unknownWords(['flex', 'text-red-500', 'md:flex', 'figure', 'held:p-1', 'paded'], { looks: { figure: 'p-1' }, statuses })).toEqual(['text-red-500', 'md:flex', 'paded']);
  });
});
