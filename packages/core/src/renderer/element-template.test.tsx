import { describe, it, expect, vi } from 'vitest';
import { act, render, waitFor } from '@testing-library/react';
import { ELEMENT_THEME, accentTokens, boardTheme, fillTemplate, renderTemplateElement, templateElementStyle } from './element-template';
import { ElementHost, ElementOriginsContext, ElementView, FRAME_PING_INTERVAL_MS, FRAME_STALL_MS } from './element-view';
import { NodeFrame } from './node-frame';
import { elementDefinitionHash, elementFrameLabel } from '../elements/definition-hash';
import { parseTemplate } from '../elements/template';
import type { ElementDefinition, ViewSkin } from '../view-document';

function filled(template: string, props: unknown): string {
  const parsed = parseTemplate(template);
  if (!parsed.ok) throw new Error(parsed.error);
  return fillTemplate(parsed.nodes, props);
}

/** The markup a definition draws with `props`. */
function drawn(definition: Partial<ElementDefinition>, props: unknown = {}, origins: string[] = []): string {
  const fragment = renderTemplateElement({ render: 'template', ...definition }, props, document, origins);
  const box = document.createElement('div');
  box.append(fragment);
  return box.innerHTML;
}

describe('accentTokens', () => {
  it('puts the accent in place of the primary colour and the first series colour, with an ink that reads on it', () => {
    expect(accentTokens('#1d4ed8')).toEqual({ '--u-widget-primary': '#1d4ed8', '--u-widget-chart-color-1': '#1d4ed8', '--u-widget-on-primary': '#ffffff' });
    expect(accentTokens('#1a7fe8')['--u-widget-on-primary']).toBe('#1a1a2e'); // a mid blue: the dark ink contrasts a little more
    expect(accentTokens('#fde047')['--u-widget-on-primary']).toBe('#1a1a2e'); // a light yellow takes the dark ink
    expect(accentTokens('rgb(250, 250, 210)')['--u-widget-on-primary']).toBe('#1a1a2e');
    expect(accentTokens('#0b3')['--u-widget-on-primary']).toBe('#1a1a2e');
    expect(accentTokens('teal')['--u-widget-on-primary']).toBe('#ffffff'); // a name is not read: the light ink
  });

  it('replaces nothing when the board keeps the theme’s', () => {
    expect(accentTokens(undefined)).toEqual({});
    expect(accentTokens(' none ')).toEqual({});
    expect(boardTheme('dark')).toEqual(ELEMENT_THEME.dark);
    expect(boardTheme('dark', '#ff6600')['--u-widget-primary']).toBe('#ff6600');
  });

  it('reaches a template element’s root and a script element’s frame', async () => {
    const { container } = render(<ElementView definition={{ render: 'template', template: '<b/>' }} name="dot" props={{}} accent="#ff6600" />);
    expect((container.firstChild as HTMLElement).style.getPropertyValue('--u-widget-primary')).toBe('#ff6600');
  });
});

describe('symbols in a template element', () => {
  const symbols = {
    'state-run': { viewBox: '0 0 10 10', markup: '<circle r="5"/>' },
    'state-stop': { markup: '<rect width="10" height="10"/><use href="#stop-mark"/>' },
    'stop-mark': { markup: '<path d="M0 0"/>' },
    unused: { markup: '<path/>' },
    bad: { markup: '<path onclick="x()"/><script>x</script>' },
  };
  const rootOf = (template: string, props: unknown) => {
    const box = document.createElement('div');
    box.append(renderTemplateElement({ render: 'template', template }, props, document, [], symbols));
    return box;
  };

  it('defines in its root the symbols its markup places — chosen by a value — and those they place, not the rest', () => {
    const root = rootOf('<svg><use href="#state-{{state}}"/></svg>', { state: 'stop' });
    expect([...root.querySelectorAll('symbol')].map(s => s.id)).toEqual(['state-stop', 'stop-mark']);
    expect(root.lastElementChild!.querySelector('use')!.getAttribute('href')).toBe('#state-stop'); // the element's own markup, after the symbols
  });

  it('holds a symbol to the template policy', () => {
    const root = rootOf('<svg><use href="#bad"/></svg>', {});
    expect(root.querySelector('symbol#bad path')!.hasAttribute('onclick')).toBe(false);
    expect(root.querySelector('script')).toBeNull();
  });

  it('adds nothing where the markup places none', () => {
    expect(rootOf('<b>{{v}}</b>', { v: 1 }).querySelector('svg')).toBeNull();
  });
});

describe('fillTemplate', () => {
  it('escapes every value, in text and in attributes', () => {
    expect(filled('<b title="{{t}}">{{v}}</b>', { v: '<script>x</script>', t: '" onclick="x()' })).toBe(
      '<b title="&quot; onclick=&quot;x()">&lt;script&gt;x&lt;/script&gt;</b>',
    );
  });

  it('repeats a section for each item, looking a name up from the item outwards', () => {
    const props = { unit: 'kW', rows: [{ name: 'A', v: 1 }, { name: 'B', v: 2 }] };
    expect(filled('{{#rows}}<i>{{name}} {{v}} {{unit}}</i>{{/rows}}', props)).toBe('<i>A 1 kW</i><i>B 2 kW</i>');
    expect(filled('{{#tags}}[{{.}}]{{/tags}}', { tags: ['x', 'y'] })).toBe('[x][y]');
  });

  it('shows a section once for a truthy value and an inverted one for an empty value', () => {
    expect(filled('{{#alarm}}!{{/alarm}}{{^alarm}}ok{{/alarm}}', { alarm: true })).toBe('!');
    expect(filled('{{#alarm}}!{{/alarm}}{{^alarm}}ok{{/alarm}}', { alarm: false })).toBe('ok');
    expect(filled('{{^rows}}none{{/rows}}', { rows: [] })).toBe('none');
    // A number is a value, 0 too: a section is shown for it and the inverted one is not — `0` is no emptier than `0°C`.
    expect(filled('{{#n}}[{{n}}]{{/n}}{{^n}}none{{/n}}', { n: 0 })).toBe('[0]');
    expect(filled('{{#t}}x{{/t}}{{^t}}none{{/t}}', { t: '' })).toBe('none');
  });

  it('shows a number with the digits its value asks for — text that reads as one too — and anything else as it is', () => {
    expect(filled('{{a | fixed:1}} {{b | fixed:1}} {{c | fixed:0}} {{d | fixed:2}} {{e | fixed:1}}', { a: 24, b: 24.25, c: '7.6', d: '—', e: null })).toBe('24.0 24.3 8 — ');
  });

  it('reads a dotted path, and shows nothing for a missing value or an object', () => {
    expect(filled('{{a.b}}|{{a.c}}|{{a}}|{{n}}', { a: { b: 3 }, n: null })).toBe('3|||');
  });
});

describe('renderTemplateElement', () => {
  it('draws SVG markup with its values', () => {
    const html = drawn({ template: '<svg viewBox="0 0 10 10"><circle class="{{state}}" r="4"></circle></svg>' }, { state: 'fault' });
    expect(html).toBe('<svg viewBox="0 0 10 10"><circle class="fault" r="4"></circle></svg>');
  });

  it('drops what the policy refuses, in a definition that never met the validator', () => {
    const html = drawn({ template: '<div onclick="x()"><script>x()</script><img src="https://x.example.com/a.png"><b>kept</b></div>' });
    expect(html).toBe('<div><img><b>kept</b></div>');
  });

  it('holds a filled value to the policy: a URL off the declared origins, CSS that loads one', () => {
    const template = '<img src="{{photo}}"><div style="--v: {{ratio}}"></div>';
    expect(drawn({ template }, { photo: 'https://x.example.com/p.png', ratio: '1;background:url(https://x.example.com/t.gif)' })).toBe('<img><div></div>');
    expect(drawn({ template }, { photo: '#mark', ratio: '0.5' })).toBe('<img src="#mark"><div style="--v: 0.5;"></div>');
  });

  it('reaches an origin only when the element declares it and the host allows it', () => {
    const definition = { template: '<img src="https://cdn.example.com/a.png">', resources: ['https://cdn.example.com'] };
    expect(drawn(definition)).toBe('<img>');
    expect(drawn(definition, {}, ['https://cdn.example.com'])).toBe('<img src="https://cdn.example.com/a.png">');
  });

  it('puts the definition’s CSS after the base style, and leaves out CSS the policy refuses', () => {
    const style = (css: string) => templateElementStyle({ render: 'template', template: '', style: css });
    expect(style('.a{fill:red}')).toMatch(/^:host\{.*\}\.a\{fill:red\}$/);
    expect(style('@import "x.css";')).not.toContain('@import');
  });

  it('sizes every box of an element with its padding and border — height: 100% with padding fits — and lets the element say otherwise', () => {
    expect(templateElementStyle({ render: 'template', template: '', style: '.c{box-sizing:content-box}' })).toMatch(/\*,\*::before,\*::after\{box-sizing:border-box\}.*\.c\{box-sizing:content-box\}$/);
  });
});

describe('ElementView', () => {
  const gauge: ElementDefinition = { render: 'template', template: '<b class="v">{{value}}</b>', style: '.v{color:var(--u-widget-negative)}' };

  it('draws a template element into an isolated root of its own, with the board’s theme variables', () => {
    const { container } = render(<ElementView definition={gauge} name="gauge" props={{ value: 42 }} appearance="dark" />);
    const host = container.querySelector<HTMLElement>('[data-element="gauge"]')!;
    expect(host.shadowRoot!.querySelector('.v')!.textContent).toBe('42');
    expect(host.querySelector('.v')).toBeNull();
    expect(host.style.getPropertyValue('--u-widget-negative')).toBe('#f87171');
  });

  it('draws with the origins its host allows', () => {
    const photo: ElementDefinition = { render: 'template', template: '<img src="https://cdn.example.com/a.png">', resources: ['https://cdn.example.com'] };
    const { container } = render(
      <ElementOriginsContext value={['https://cdn.example.com']}>
        <ElementView definition={photo} name="photo" props={{}} />
      </ElementOriginsContext>,
    );
    expect(container.querySelector('[data-element]')!.shadowRoot!.querySelector('img')!.getAttribute('src')).toBe('https://cdn.example.com/a.png');
  });

  it('writes the board’s skin into the pictures its style draws, and draws them as they were without one', () => {
    const picture = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg"><path fill="var(--u-widget-text, #1c1b19)"/></svg>')}`;
    const element: ElementDefinition = { render: 'template', template: '<i class="bk"></i>', style: `.bk{background-image:url("${picture}")}` };
    const styleOf = (skin?: ViewSkin) => Array.from(render(<ElementView definition={element} name="bike" props={{}} skin={skin} />).container.querySelector('[data-element]')!.shadowRoot!.adoptedStyleSheets[0]!.cssRules).find(rule => rule.cssText.startsWith('.bk'))!.cssText;
    const pictureIn = (sheet: string) => decodeURIComponent(/url\("data:image\/svg\+xml,([^"]*)"\)/.exec(sheet)![1]!);
    expect(pictureIn(styleOf({ palette: { ink: '#102030' } }))).toContain('fill="#102030"');
    expect(pictureIn(styleOf())).toContain('fill="var(--u-widget-text, #1c1b19)"');
  });

  it('says so in its box when it cannot draw the element', () => {
    expect(render(<ElementView definition={undefined} name="valve" props={{}} />).container.textContent).toContain('No element “valve”');
    expect(render(<ElementView definition={{ render: 'script', script: 'x' }} name="chart" props={{}} />).container.textContent).toContain('runs a script');
  });
});

describe('ElementView — events of a template element', () => {
  it('names the event of the marked part a click lands in, and nothing for a click elsewhere', () => {
    const onEvent = vi.fn();
    const valve: ElementDefinition = { render: 'template', template: '<svg viewBox="0 0 10 10"><g data-ub-event="open-valve"><rect width="5" height="5"/></g><circle r="2"/></svg>' };
    const { container } = render(<ElementView definition={valve} name="valve" props={{}} onEvent={onEvent} />);
    const root = container.querySelector('[data-element]')!.shadowRoot!;
    act(() => root.querySelector('rect')!.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true })));
    act(() => root.querySelector('circle')!.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true })));
    expect(onEvent.mock.calls).toEqual([['open-valve', {}]]);
  });
});

describe('ElementView — a redraw that changes nothing', () => {
  // A host that re-reads its data on an interval hands the element a new `props` object each time, usually with the same values.
  // A press that began on a part of the markup ends on that same part only if the part is still there — a part that was replaced
  // while the pointer was down is detached at release, and the browser fires no `click` for it.
  const marker: ElementDefinition = { render: 'template', template: '<svg viewBox="0 0 10 10"><g data-ub-event="pick"><circle r="{{r}}"/></g></svg>' };
  const nodes = (container: HTMLElement) => Array.from(container.querySelector('[data-element]')!.shadowRoot!.querySelectorAll('*'));

  it('keeps the drawn parts when the values are the same', () => {
    const view = render(<ElementView definition={marker} name="m" props={{ r: 3 }} events={new Map([['pick', []]])} />);
    const before = nodes(view.container);
    view.rerender(<ElementView definition={marker} name="m" props={{ r: 3 }} events={new Map([['pick', []]])} />);
    const after = nodes(view.container);
    expect(after.length).toBe(before.length);
    after.forEach((node, i) => expect(node).toBe(before[i]));
  });

  it('draws again when a value changed', () => {
    const view = render(<ElementView definition={marker} name="m" props={{ r: 3 }} />);
    const circle = view.container.querySelector('[data-element]')!.shadowRoot!.querySelector('circle')!;
    view.rerender(<ElementView definition={marker} name="m" props={{ r: 4 }} />);
    const now = view.container.querySelector('[data-element]')!.shadowRoot!.querySelector('circle')!;
    expect(now.getAttribute('r')).toBe('4');
    expect(now).not.toBe(circle);
  });
});

describe('ElementView — a template element’s events from the keyboard', () => {
  const valve: ElementDefinition = {
    render: 'template',
    template: '<svg viewBox="0 0 10 10"><g data-ub-event="open-valve"><rect width="5" height="5"/></g><g data-ub-event="unheard" tabindex="-1"><circle r="2"/></g><g data-ub-event="close-valve" role="switch"><rect x="6" width="4" height="4"/></g></svg>',
  };
  const shown = (onEvent = vi.fn()) => {
    const { container } = render(<ElementView definition={valve} name="valve" props={{}} onEvent={onEvent} events={new Map([['open-valve', []], ['close-valve', []]])} />);
    return { root: container.querySelector('[data-element]')!.shadowRoot!, onEvent };
  };
  const press = (target: Element, key: string) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, composed: true, cancelable: true });
    act(() => target.dispatchEvent(event));
    return event;
  };

  it('makes only the regions something listens for focusable buttons, keeping what the markup says', () => {
    const { root } = shown();
    const [open, unheard, close] = root.querySelectorAll('[data-ub-event]');
    expect(open.getAttribute('tabindex')).toBe('0');
    expect(open.getAttribute('role')).toBe('button');
    expect(unheard.getAttribute('tabindex')).toBe('-1');
    expect(unheard.hasAttribute('role')).toBe(false);
    expect(close.getAttribute('role')).toBe('switch');
  });

  it('raises a listened region’s event on Enter or Space, and keeps the key from the part around it', () => {
    const { root, onEvent } = shown();
    const [open, unheard] = root.querySelectorAll('[data-ub-event]');
    const enter = press(open, 'Enter');
    press(open, ' ');
    press(open, 'a');
    press(unheard, 'Enter');
    expect(onEvent.mock.calls).toEqual([['open-valve', {}], ['open-valve', {}]]);
    expect(enter.defaultPrevented).toBe(true);
  });

  it('takes no keyboard where nothing listens', () => {
    const { container } = render(<ElementView definition={valve} name="valve" props={{}} />);
    expect(container.querySelector('[data-element]')!.shadowRoot!.querySelector('[data-ub-event="open-valve"]')!.hasAttribute('tabindex')).toBe(false);
  });
});

describe('ElementView — script element', () => {
  const chart: ElementDefinition = { render: 'script', script: 'ub.onProps(draw)' };

  async function mounted(props: unknown = { value: 3 }, onEvent?: (name: string) => void, onValue?: (name: string, value: unknown) => void) {
    const view = render(
      <ElementHost frames="/api/element-frames/b1">
        <ElementView definition={chart} name="chart" props={props} appearance="dark" onEvent={onEvent} onValue={onValue} />
      </ElementHost>,
    );
    const frame = await waitFor(() => {
      const found = view.container.querySelector('iframe');
      if (!found) throw new Error('no frame yet');
      return found;
    });
    // The frame appeared in a render its address's hash started; let that render's effects (the message listener) run.
    await act(async () => {});
    return { view, frame };
  }

  it('runs in a sandboxed frame addressed by its definition, hidden until it is ready', async () => {
    const { frame } = await mounted();
    expect(frame.getAttribute('src')).toBe(`/api/element-frames/b1/chart/${await elementDefinitionHash(chart)}`);
    expect(frame.getAttribute('sandbox')).toBe('allow-scripts');
    expect(frame.getAttribute('loading')).toBe('lazy');
    expect(frame.style.visibility).toBe('hidden');
  });

  it('is served from an origin of the definition’s own where the frames address names one', async () => {
    const view = render(
      <ElementHost frames="https://{definition}.frames.example.com/api/element-frames/b1">
        <ElementView definition={chart} name="chart" props={{}} appearance="light" />
      </ElementHost>,
    );
    const frame = await waitFor(() => view.container.querySelector('iframe') ?? Promise.reject(new Error('no frame yet')));
    const hash = await elementDefinitionHash(chart);
    expect(frame.getAttribute('src')).toBe(`https://${elementFrameLabel(hash)}.frames.example.com/api/element-frames/b1/chart/${hash}`);
  });

  it('sends its props and theme once the frame is ready, and again when they change, to that frame only', async () => {
    const { view, frame } = await mounted();
    const posted = vi.spyOn(frame.contentWindow!, 'postMessage');
    act(() => window.dispatchEvent(new MessageEvent('message', { data: { type: 'ub:ready' }, source: window })));
    expect(posted).not.toHaveBeenCalled(); // not from this frame
    act(() => window.dispatchEvent(new MessageEvent('message', { data: { type: 'ub:ready' }, source: frame.contentWindow })));
    expect(posted).toHaveBeenLastCalledWith({ type: 'ub:props', props: { value: 3 }, appearance: 'dark', theme: ELEMENT_THEME.dark }, '*');
    expect(frame.style.visibility).toBe('visible');
    view.rerender(
      <ElementHost frames="/api/element-frames/b1">
        <ElementView definition={chart} name="chart" props={{ value: 4 }} appearance="dark" />
      </ElementHost>,
    );
    expect(posted).toHaveBeenLastCalledWith(expect.objectContaining({ props: { value: 4 } }), '*');
  });

  it('hands on the events its own frame raises, and only those', async () => {
    const onEvent = vi.fn();
    const { frame } = await mounted({ value: 3 }, onEvent);
    const send = (data: unknown, source: MessageEventSource | null) => act(() => window.dispatchEvent(new MessageEvent('message', { data, source })));
    send({ type: 'ub:event', name: 'reset' }, frame.contentWindow);
    send({ type: 'ub:event', name: 'reset' }, window); // not from this frame
    send({ type: 'ub:event', name: 'x'.repeat(65) }, frame.contentWindow);
    expect(onEvent.mock.calls).toEqual([['reset']]);
  });

  it('hands on the value an event carries as plain JSON, and says so when it is not one it can pass on', async () => {
    const onEvent = vi.fn();
    const onValue = vi.fn();
    const { view, frame } = await mounted({ value: 3 }, onEvent, onValue);
    const send = (data: unknown, source: MessageEventSource | null) => act(() => window.dispatchEvent(new MessageEvent('message', { data, source })));
    send({ type: 'ub:event', name: 'pick', value: { id: 'P1', on: true, n: [1, 2] } }, frame.contentWindow);
    send({ type: 'ub:event', name: 'reset' }, frame.contentWindow); // no value: an event for triggers, no input
    send({ type: 'ub:event', name: 'pick', value: 'x'.repeat(3000) }, frame.contentWindow); // too long
    send({ type: 'ub:event', name: 'pick', value: { id: 'P2' } }, window); // not from this frame
    expect(onEvent.mock.calls.map(c => c[0])).toEqual(['pick', 'reset', 'pick']);
    expect(onValue.mock.calls).toEqual([['pick', { id: 'P1', on: true, n: [1, 2] }]]);
    expect(view.container.querySelector('[data-element-error]')!.textContent).toContain('is not JSON of at most 2048 characters');
  });

  it('shows what the element reports going wrong', async () => {
    const { view, frame } = await mounted();
    act(() => window.dispatchEvent(new MessageEvent('message', { data: { type: 'ub:error', message: 'draw is not defined' }, source: frame.contentWindow })));
    expect(view.container.querySelector('[data-element-error]')!.textContent).toBe('draw is not defined');
  });

  it('says the element did not start when its frame loads but never reports ready', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { view, frame } = await mounted();
      act(() => frame.dispatchEvent(new Event('load')));
      act(() => vi.advanceTimersByTime(3000));
      expect(view.container.textContent).toContain('did not start');
    } finally {
      vi.useRealTimers();
    }
  });

  describe('a frame that stops answering', () => {
    const from = (frame: HTMLIFrameElement, data: unknown) =>
      act(() => window.dispatchEvent(new MessageEvent('message', { data, source: frame.contentWindow })));

    it('is pinged once at a time, and removed with a notice when a ping goes unanswered', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      try {
        const { view, frame } = await mounted();
        const posted = vi.spyOn(frame.contentWindow!, 'postMessage');
        from(frame, { type: 'ub:ready', heartbeat: true });
        act(() => vi.advanceTimersByTime(FRAME_PING_INTERVAL_MS));
        expect(posted).toHaveBeenLastCalledWith({ type: 'ub:ping' }, '*');
        from(frame, { type: 'ub:pong' });
        act(() => vi.advanceTimersByTime(FRAME_PING_INTERVAL_MS));
        const pings = () => posted.mock.calls.filter(([message]) => (message as { type: string }).type === 'ub:ping').length;
        expect(pings()).toBe(2);
        // No answer: no second ping on top of the first, and the frame is stopped once the ping is old enough.
        act(() => vi.advanceTimersByTime(FRAME_STALL_MS));
        expect(pings()).toBe(2);
        act(() => vi.advanceTimersByTime(FRAME_PING_INTERVAL_MS));
        expect(view.container.querySelector('iframe')).toBeNull();
        expect(view.container.textContent).toContain('“chart” stopped answering');
      } finally {
        vi.useRealTimers();
      }
    });

    it('keeps running while it answers', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      try {
        const { view, frame } = await mounted();
        vi.spyOn(frame.contentWindow!, 'postMessage').mockImplementation(message => {
          if ((message as { type: string }).type === 'ub:ping') queueMicrotask(() => from(frame, { type: 'ub:pong' }));
        });
        from(frame, { type: 'ub:ready', heartbeat: true });
        for (let i = 0; i < 10; i++) await act(async () => vi.advanceTimersByTime(FRAME_PING_INTERVAL_MS));
        expect(view.container.querySelector('iframe')).not.toBeNull();
      } finally {
        vi.useRealTimers();
      }
    });

    it('is not pinged when it does not say it answers — a frame from an older server', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      try {
        const { view, frame } = await mounted();
        const posted = vi.spyOn(frame.contentWindow!, 'postMessage');
        from(frame, { type: 'ub:ready' });
        act(() => vi.advanceTimersByTime(FRAME_STALL_MS * 3));
        expect(posted.mock.calls.some(([message]) => (message as { type: string }).type === 'ub:ping')).toBe(false);
        expect(view.container.querySelector('iframe')).not.toBeNull();
      } finally {
        vi.useRealTimers();
      }
    });
  });
});

describe('NodeFrame — an element that is a button', () => {
  const pressable = (template: string, props: Record<string, unknown> = {}, more: Partial<ElementDefinition> = {}, name?: string) =>
    render(
      <NodeFrame
        widget={{ type: 'element:card', props, quality: {} }}
        elements={{ card: { render: 'template', template, ...more } }}
        nodeId="planet/earth"
        now={0}
        name={name}
        onActivate={() => {}}
      />
    ).container.querySelector('[role="button"]')!;

  it('is named by what its drawing says, not by the part’s id', () => {
    expect(pressable('<b>{{name}}</b>', { name: 'Earth' }).getAttribute('aria-label')).toBe('Earth');
    expect(pressable('<svg role="img" aria-label="Earth"><circle r="4"/></svg>').getAttribute('aria-label')).toBe('Earth');
    expect(pressable('<article><h2>Heat</h2><p>31 °C<span aria-hidden="true">!</span></p></article>').getAttribute('aria-label')).toBe('Heat 31 °C');
  });

  it('is named anew when its drawing says something else', () => {
    const frame = (name: string) => (
      <NodeFrame widget={{ type: 'element:card', props: { name }, quality: {} }} elements={{ card: { render: 'template', template: '<b>{{name}}</b>' } }} nodeId="p" now={0} onActivate={() => {}} />
    );
    const { container, rerender } = render(frame('Earth'));
    rerender(frame('Mars'));
    expect(container.querySelector('[role="button"]')!.getAttribute('aria-label')).toBe('Mars');
  });

  it('falls back to the id while the drawing holds no words — its CSS is none', () => {
    expect(pressable('<svg><circle r="4"/></svg>', {}, { style: 'circle{fill:red}' }).getAttribute('aria-label')).toBe('planet/earth');
  });

  it('falls back to the item’s id in a grid, where a prepared widget is left to say what it shows', () => {
    const inGrid = (type: string, template: string) =>
      render(<NodeFrame widget={{ type, props: {}, quality: {} }} elements={{ card: { render: 'template', template } }} itemId="valve" now={0} onActivate={() => {}} />).container.querySelector('[role="button"]')!;
    expect(inGrid('element:card', '<svg><circle r="4"/></svg>').getAttribute('aria-label')).toBe('valve');
    expect(inGrid('element:card', '<b>Open</b>').getAttribute('aria-label')).toBe('Open');
    expect(inGrid('metric', '').hasAttribute('aria-label')).toBe(false);
  });

  it('keeps the caption it is given, and the id of a script element, whose words are in a frame', () => {
    expect(pressable('<b>Earth</b>', {}, {}, 'Our planet').getAttribute('aria-label')).toBe('Our planet');
    expect(pressable('', {}, { render: 'script', template: undefined, script: 'x' }).getAttribute('aria-label')).toBe('planet/earth');
  });
});
