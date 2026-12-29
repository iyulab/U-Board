import React from 'react';
import { render, screen, act, fireEvent, waitFor, within } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { setMediaOrigins } from '@iyulab/u-widgets';
import { ViewerPage } from './ViewerPage';
import type { CanvasView, GridCanvasItem, GridView } from '../view-document';
import { cellAspectRatio } from '../renderer/canvas-cell';
import type { Adapter, ResolvedBinding } from '../adapter';
import { NodeFrame, type NodeFrameProps } from '../renderer/node-frame';

const viewerProps = vi.fn();

vi.mock('@canvas-kit/viewer', () => ({
  Viewer: (props: Record<string, unknown>) => {
    viewerProps(props);
    // The real viewer is a focusable region; the keys and the menu look for it.
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    return <div data-testid="viewer" role="region" tabIndex={0} />;
  },
}));

afterEach(() => {
  vi.useRealTimers();
  viewerProps.mockClear();
});

const lastViewerProps = () => viewerProps.mock.lastCall![0] as Record<string, any>;

/** The title a node's frame carries — its quality in words — read off the `NodeFrame` an overlay draws. */
function frameTitle(content: React.ReactNode): string | undefined {
  const element = content as React.ReactElement<NodeFrameProps>;
  return (NodeFrame(element.props) as React.ReactElement<{ title?: string }>).props.title;
}

function doc(): CanvasView {
  return { kind: 'canvas', background: {}, nodes: [], connectors: [] };
}

function docWithBinding(): CanvasView {
  return {
    kind: 'canvas',
    background: {},
    nodes: [
      {
        id: 'n1',
        x: 0,
        y: 0,
        anchored: false,
        widget: { type: 'uw-status', bindings: { value: { adapter: 'cmms', ref: 'k' } } },
      },
    ],
    connectors: [],
  };
}

class SpyAdapter implements Adapter {
  readonly id = 'cmms';
  resolve = vi.fn(
    async (): Promise<ResolvedBinding> => ({ value: 'running', quality: 'live' })
  );
}

describe('ViewerPage', () => {
  it('renders the given document at once, with no import control of its own', async () => {
    render(<ViewerPage adapters={[]} width={400} height={300} document={doc()} />);
    expect(screen.queryByText('Import')).not.toBeInTheDocument();
    expect(await screen.findByTestId('viewer')).toBeInTheDocument();
  });

  it('re-resolves bindings on each pollIntervalMs tick when given', async () => {
    vi.useFakeTimers();
    const adapter = new SpyAdapter();
    const adapters = [adapter];
    const initialDocument = docWithBinding();

    render(
      <ViewerPage
        adapters={adapters}
        width={400}
        height={300}
        document={initialDocument}
        pollIntervalMs={1000}
      />
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(adapter.resolve).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(adapter.resolve).toHaveBeenCalledTimes(2);
  });

  it('shows a document given later in place of the first, resolving its bindings', async () => {
    const adapter = new SpyAdapter();
    const adapters = [adapter];
    const first = docWithBinding();
    const { rerender } = render(<ViewerPage adapters={adapters} width={400} height={300} document={first} />);
    await waitFor(() => expect(adapter.resolve).toHaveBeenCalledWith('k'));

    const second = docWithBinding();
    second.nodes[0].widget.bindings = { value: { adapter: 'cmms', ref: 'k2' } };
    rerender(<ViewerPage adapters={adapters} width={400} height={300} document={second} />);
    await waitFor(() => expect(adapter.resolve).toHaveBeenCalledWith('k2'));

    // The same document object again is not a new document.
    const calls = adapter.resolve.mock.calls.length;
    rerender(<ViewerPage adapters={adapters} width={400} height={300} document={second} />);
    await new Promise(r => setTimeout(r, 20));
    expect(adapter.resolve.mock.calls.length).toBe(calls);
  });

  describe('sizing and fit', () => {
    function docWithBackground(): CanvasView {
      return { kind: 'canvas', background: { image: { src: 'bg.png', width: 1200, height: 800 } }, nodes: [], connectors: [] };
    }

    it('lets the viewer follow its container when width/height are omitted', async () => {
      render(<ViewerPage adapters={[]} document={doc()} />);
      await screen.findByTestId('viewer');
      const props = viewerProps.mock.lastCall![0];
      expect(props.width).toBeUndefined();
      expect(props.height).toBeUndefined();
    });

    it('passes an explicit width/height through to the viewer', async () => {
      render(<ViewerPage adapters={[]} width={400} height={300} document={doc()} />);
      await screen.findByTestId('viewer');
      const props = viewerProps.mock.lastCall![0];
      expect(props.width).toBe(400);
      expect(props.height).toBe(300);
    });

    it('fits the whole document into view when it opens, once the viewport size is known', async () => {
      render(<ViewerPage adapters={[]} document={docWithBackground()} />);
      await screen.findByTestId('viewer');
      act(() => lastViewerProps().onViewportResize({ width: 632, height: 432 }));
      // (632 - 2×16) / 1200 = 0.5, centered
      expect(lastViewerProps().transform).toEqual({ x: 16, y: 16, scale: 0.5 });
    });

    it('never magnifies a board smaller than the view', async () => {
      render(<ViewerPage adapters={[]} document={docWithBackground()} />);
      await screen.findByTestId('viewer');
      act(() => lastViewerProps().onViewportResize({ width: 4000, height: 3000 }));
      expect(lastViewerProps().transform.scale).toBe(1);
    });

    it('keeps the board fitted as the view resizes, until the user pans or zooms', async () => {
      render(<ViewerPage adapters={[]} document={docWithBackground()} />);
      await screen.findByTestId('viewer');
      act(() => lastViewerProps().onViewportResize({ width: 632, height: 432 }));
      act(() => lastViewerProps().onViewportResize({ width: 332, height: 232 }));
      expect(lastViewerProps().transform.scale).toBeCloseTo(0.25);

      act(() => lastViewerProps().onTransformChange({ x: 1, y: 2, scale: 0.7 }));
      act(() => lastViewerProps().onViewportResize({ width: 632, height: 432 }));
      expect(lastViewerProps().transform).toEqual({ x: 1, y: 2, scale: 0.7 });
    });

    it('fits again on demand from the "Fit to view" control', async () => {
      render(<ViewerPage adapters={[]} document={docWithBackground()} zoomButtons />);
      await screen.findByTestId('viewer');
      act(() => lastViewerProps().onViewportResize({ width: 632, height: 432 }));
      act(() => lastViewerProps().onTransformChange({ x: 1, y: 2, scale: 0.7 }));

      fireEvent.click(screen.getByRole('button', { name: 'Fit to view' }));

      expect(lastViewerProps().transform).toEqual({ x: 16, y: 16, scale: 0.5 });
    });

    it("does not re-fit when a poll refreshes the values, so the user's pan/zoom survives", async () => {
      vi.useFakeTimers();
      render(<ViewerPage adapters={[new SpyAdapter()]} document={docWithBinding()} pollIntervalMs={1000} />);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      act(() => lastViewerProps().onViewportResize({ width: 632, height: 432 }));
      act(() => lastViewerProps().onTransformChange({ x: 1, y: 2, scale: 0.7 }));

      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });
      expect(lastViewerProps().transform).toEqual({ x: 1, y: 2, scale: 0.7 });
    });

    it('names the board view for assistive technology', async () => {
      render(<ViewerPage adapters={[]} document={doc()} ariaLabel="Line 2 floor" />);
      await screen.findByTestId('viewer');
      expect(lastViewerProps().ariaLabel).toBe('Line 2 floor');
    });

    it('lets a keyboard pan or zoom in the view end following, like a pointer one', async () => {
      render(<ViewerPage adapters={[]} document={docWithBackground()} />);
      await screen.findByTestId('viewer');
      act(() => lastViewerProps().onViewportResize({ width: 632, height: 432 }));
      act(() => lastViewerProps().onTransformChange({ x: -24, y: 16, scale: 0.5 })); // an arrow press
      act(() => lastViewerProps().onViewportResize({ width: 332, height: 232 }));
      expect(lastViewerProps().transform).toEqual({ x: -24, y: 16, scale: 0.5 });
    });

    it('zooms in and out from keyboard-operable controls, around the middle of the view', async () => {
      render(<ViewerPage adapters={[]} document={docWithBackground()} zoomButtons />);
      await screen.findByTestId('viewer');
      act(() => lastViewerProps().onViewportResize({ width: 632, height: 432 }));

      fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
      expect(lastViewerProps().transform.scale).toBeCloseTo(0.625);
      fireEvent.click(screen.getByRole('button', { name: 'Zoom out' }));
      expect(lastViewerProps().transform.scale).toBeCloseTo(0.5);
    });

    it('offers no fit control for an empty document, and leaves its view at identity', async () => {
      render(<ViewerPage adapters={[]} document={doc()} zoomButtons />);
      await screen.findByTestId('viewer');
      act(() => lastViewerProps().onViewportResize({ width: 632, height: 432 }));
      expect(screen.queryByRole('button', { name: 'Fit to view' })).not.toBeInTheDocument();
      fireEvent.contextMenu(screen.getByTestId('viewer'));
      expect(screen.getAllByRole('menuitem').map(item => item.textContent)).toEqual(['Zoom in', 'Zoom out']);
      expect(lastViewerProps().transform).toEqual({ x: 0, y: 0, scale: 1 });
    });
  });
});

describe('ViewerPage view menu', () => {
  function docWithBackground(): CanvasView {
    return { kind: 'canvas', background: { image: { src: 'bg.png', width: 1200, height: 800 } }, nodes: [], connectors: [] };
  }

  const open = async (props: Partial<React.ComponentProps<typeof ViewerPage>> = {}) => {
    render(<ViewerPage adapters={[]} document={docWithBackground()} {...props} />);
    const viewer = await screen.findByTestId('viewer');
    act(() => lastViewerProps().onViewportResize({ width: 632, height: 432 }));
    return viewer;
  };

  afterEach(() => {
    delete (window as { matchMedia?: unknown }).matchMedia;
    window.getSelection()?.removeAllRanges();
  });

  it('draws no zoom buttons unless the host asks for them', async () => {
    await open();
    expect(screen.queryByRole('button', { name: 'Zoom in' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Fit to view' })).not.toBeInTheDocument();
  });

  it('opens a menu on a right click, and an item does its work and closes it', async () => {
    const viewer = await open();
    act(() => lastViewerProps().onTransformChange({ x: 1, y: 2, scale: 0.7 }));
    // `fireEvent` answers false when the event's default was prevented — the browser's own menu is not shown.
    expect(fireEvent.contextMenu(viewer, { clientX: 50, clientY: 60 })).toBe(false);

    const menu = screen.getByRole('menu', { name: 'View' });
    expect(within(menu).getAllByRole('menuitem').map(item => item.textContent)).toEqual(['Zoom in', 'Zoom out', 'Fit to view']);
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Fit to view' }));

    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(lastViewerProps().transform).toEqual({ x: 16, y: 16, scale: 0.5 });
  });

  it('does not close when a press lands on an item before the click — where a button takes no focus', async () => {
    const viewer = await open();
    fireEvent.contextMenu(viewer);
    // A press on an item has its default prevented, so the focus stays and the menu stays until the click.
    expect(fireEvent.mouseDown(screen.getByRole('menuitem', { name: 'Zoom out' }))).toBe(false);
    expect(screen.getByRole('menu')).toBeInTheDocument();
  });

  it('zooms around the middle from the menu', async () => {
    const viewer = await open();
    fireEvent.contextMenu(viewer);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Zoom in' }));
    expect(lastViewerProps().transform.scale).toBeCloseTo(0.625);
    fireEvent.contextMenu(viewer);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Zoom out' }));
    expect(lastViewerProps().transform.scale).toBeCloseTo(0.5);
  });

  it('puts the focus on the first item, moves it with the arrow keys, and gives it back to the board on Escape', async () => {
    const viewer = await open();
    viewer.focus();
    fireEvent.contextMenu(viewer);
    const menu = screen.getByRole('menu');
    expect(screen.getByRole('menuitem', { name: 'Zoom in' })).toHaveFocus();

    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(screen.getByRole('menuitem', { name: 'Zoom out' })).toHaveFocus();
    fireEvent.keyDown(menu, { key: 'End' });
    expect(screen.getByRole('menuitem', { name: 'Fit to view' })).toHaveFocus();
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(screen.getByRole('menuitem', { name: 'Zoom in' })).toHaveFocus();
    fireEvent.keyDown(menu, { key: 'ArrowUp' });
    expect(screen.getByRole('menuitem', { name: 'Fit to view' })).toHaveFocus();

    fireEvent.keyDown(menu, { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(viewer).toHaveFocus();
  });

  it('closes on a press anywhere else', async () => {
    const viewer = await open();
    fireEvent.contextMenu(viewer);
    expect(screen.getByRole('menu')).toBeInTheDocument();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('disables an item the zoom bounds have reached', async () => {
    const viewer = await open();
    act(() => lastViewerProps().onTransformChange({ x: 0, y: 0, scale: 10 }));
    fireEvent.contextMenu(viewer);
    expect(screen.getByRole('menuitem', { name: 'Zoom in' })).toBeDisabled();
    expect(screen.getByRole('menuitem', { name: 'Zoom out' })).toBeEnabled();
  });

  it("leaves the browser's own menu on a link, a place to type, selected text and with Shift held", async () => {
    const viewer = await open();
    const link = document.createElement('a');
    link.href = 'https://example.com/';
    const field = document.createElement('input');
    viewer.parentElement!.append(link, field);

    expect(fireEvent.contextMenu(link)).toBe(true);
    expect(fireEvent.contextMenu(field)).toBe(true);
    expect(fireEvent.contextMenu(viewer, { shiftKey: true })).toBe(true);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    const text = document.createElement('p');
    text.textContent = 'a figure';
    viewer.parentElement!.append(text);
    const range = document.createRange();
    range.selectNodeContents(text);
    window.getSelection()!.addRange(range);
    expect(fireEvent.contextMenu(viewer)).toBe(true);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('fits on the 0 key when the board itself holds the focus, and not from a part of it', async () => {
    const viewer = await open();
    act(() => lastViewerProps().onTransformChange({ x: 1, y: 2, scale: 0.7 }));
    const part = document.createElement('button');
    viewer.parentElement!.append(part);

    fireEvent.keyDown(part, { key: '0' });
    expect(lastViewerProps().transform).toEqual({ x: 1, y: 2, scale: 0.7 });
    fireEvent.keyDown(viewer, { key: '0', ctrlKey: true });
    expect(lastViewerProps().transform).toEqual({ x: 1, y: 2, scale: 0.7 });
    fireEvent.keyDown(viewer, { key: '0' });
    expect(lastViewerProps().transform).toEqual({ x: 16, y: 16, scale: 0.5 });
  });

  it('has no menu and no 0 key when the host turns it off', async () => {
    const viewer = await open({ contextMenu: false });
    act(() => lastViewerProps().onTransformChange({ x: 1, y: 2, scale: 0.7 }));
    expect(fireEvent.contextMenu(viewer)).toBe(true);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    fireEvent.keyDown(viewer, { key: '0' });
    expect(lastViewerProps().transform).toEqual({ x: 1, y: 2, scale: 0.7 });
  });

  it('does not draw the zoom buttons on a screen that cannot hover — a finger pinches', async () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }) as unknown as typeof window.matchMedia;
    await open({ contextMenu: false });
    expect(screen.queryByRole('button', { name: 'Zoom in' })).not.toBeInTheDocument();
  });

  it('still draws them on any screen when the host asks', async () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }) as unknown as typeof window.matchMedia;
    await open({ contextMenu: false, zoomButtons: true });
    expect(screen.getByRole('button', { name: 'Zoom in' })).toBeInTheDocument();
  });
});

describe('ViewerPage labels', () => {
  class FailingAdapter implements Adapter {
    readonly id = 'cmms';
    resolve = vi.fn(async (): Promise<ResolvedBinding> => ({ value: undefined, quality: 'disconnected', reason: 'auth' }));
  }
  const ko = {
    zoomIn: '확대',
    zoomOut: '축소',
    fitToView: '화면에 맞추기',
    boardRegion: '보드',
    qualityText: {
      quality: { stale: '갱신 지연', disconnected: '연결 끊김' },
      reason: { transport: '연결 불가', auth: '자격 거부', address: '값 없음', format: '형식 오류', source: '원천 오류', throttled: '한도 초과', lagging: '갱신 지연', unchanged: '값 멈춤', pending: '읽는 중' },
      age: () => '조금 전',
      brief: {
        quality: { stale: '지난 값', disconnected: '값 없음' },
        reason: { transport: '응답 없음', auth: '인증 거부', address: '값 못 찾음', format: '형식 오류', source: '원천 오류', throttled: '한도', lagging: '늦음', unchanged: '값 멈춤', pending: '읽는 중' },
      },
    },
  };

  it('shows the given text on its controls, view and quality tooltips', async () => {
    render(<ViewerPage adapters={[new FailingAdapter()]} document={docWithBinding()} labels={ko} zoomButtons />);
    await screen.findByTestId('viewer');
    expect(screen.getByRole('button', { name: '확대' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '축소' })).toBeInTheDocument();
    expect(lastViewerProps().ariaLabel).toBe('보드');
    await vi.waitFor(() => {
      expect(frameTitle(lastViewerProps().overlays[0].content)).toBe('연결 끊김 (자격 거부)');
    });
  });

  it('keeps English for any label not given', async () => {
    render(<ViewerPage adapters={[new SpyAdapter()]} document={docWithBinding()} labels={{ zoomIn: '확대' }} zoomButtons />);
    await screen.findByTestId('viewer');
    expect(screen.getByRole('button', { name: 'Zoom out' })).toBeInTheDocument();
    expect(lastViewerProps().ariaLabel).toBe('Board');
  });

  it('settles when labels are passed as a new object on every render', async () => {
    const adapters = [new SpyAdapter()];
    const { rerender } = render(<ViewerPage adapters={adapters} document={docWithBinding()} labels={{ ...ko }} />);
    await screen.findByTestId('viewer');
    rerender(<ViewerPage adapters={adapters} document={docWithBinding()} labels={{ ...ko }} />);
    // Settled: a 50 ms window with no render. A render loop never gets one; a slow machine only takes longer to reach
    // it (one fixed window read a late resolve under load as a loop).
    let settled = false;
    for (let i = 0; i < 40 && !settled; i++) {
      const calls = viewerProps.mock.calls.length;
      await new Promise(resolve => setTimeout(resolve, 50));
      settled = viewerProps.mock.calls.length === calls;
    }
    expect(settled).toBe(true);
  });
});

describe('ViewerPage liveness', () => {
  class GatedAdapter implements Adapter {
    readonly id = 'cmms';
    hold = false;
    resolve = vi.fn((): Promise<ResolvedBinding> =>
      this.hold ? new Promise(() => {}) : Promise.resolve({ value: 'running', quality: 'live', observedAt: new Date().toISOString() })
    );
  }

  it('shows when the values were last updated while it polls, and nothing of the kind when it does not', async () => {
    vi.useFakeTimers({ now: new Date('2026-10-07T05:00:00Z') });
    const adapters = [new GatedAdapter()];
    const { unmount } = render(<ViewerPage adapters={adapters} document={docWithBinding()} pollIntervalMs={1000} />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    const time = new Intl.DateTimeFormat('en', { timeStyle: 'medium' }).format(Date.parse('2026-10-07T05:00:00Z'));
    expect(screen.getByText(`Updated ${time}`)).toBeInTheDocument();
    unmount();

    render(<ViewerPage adapters={adapters} document={docWithBinding()} />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.queryByText(/Updated/)).not.toBeInTheDocument();
  });

  it('says it is not updating and shows every value as last known, once a poll goes unanswered', async () => {
    vi.useFakeTimers({ now: new Date('2026-10-07T05:00:00Z') });
    const adapter = new GatedAdapter();
    render(<ViewerPage adapters={[adapter]} document={docWithBinding()} pollIntervalMs={1000} />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    const contentTitle = () => frameTitle(lastViewerProps().overlays[0].content);
    expect(contentTitle()).toBeUndefined(); // live: not announced
    // The live region is there before it has anything to say — one inserted with its text already
    // in it is not announced by many screen readers.
    expect(screen.getByRole('status')).toBeEmptyDOMElement();

    adapter.hold = true;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    const time = new Intl.DateTimeFormat('en', { timeStyle: 'medium' }).format(Date.parse('2026-10-07T05:00:00Z'));
    expect(screen.getByRole('status')).toHaveTextContent(`Not updating — last updated ${time}`);
    expect(contentTitle()).toMatch(/^stale — showing last known value/);
  });

  it('says once that it is not updating: its parts keep their last values drained, with no frame or tag of their own', async () => {
    vi.useFakeTimers({ now: new Date('2026-10-07T05:00:00Z') });
    let answer: ResolvedBinding = { value: 'running', quality: 'live' };
    const adapters: Adapter[] = [{ id: 'cmms', resolve: async () => answer }];
    render(<ViewerPage adapters={adapters} document={docWithBinding()} pollIntervalMs={1000} />);
    const after = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
    const part = () => {
      const { container, unmount } = render(<>{lastViewerProps().overlays[0].content}</>);
      const frame = container.querySelector<HTMLElement>('[data-node-id]')!;
      const seen = { quality: frame.dataset.quality, framed: frame.style.boxSizing === 'border-box', tag: container.querySelector('[data-quality-badge]') !== null, drained: container.querySelector<HTMLElement>('u-widget')?.style.filter === 'grayscale(1)' };
      unmount();
      return seen;
    };
    await after(0);
    answer = { value: 'running', quality: 'stale', reason: 'transport' };
    await after(1000);
    // Not said for the board yet: the part says it.
    expect(part()).toEqual({ quality: 'stale', framed: true, tag: true, drained: true });
    await after(2000);
    expect(screen.getByRole('status')).toHaveTextContent(/^Not updating/);
    expect(part()).toEqual({ quality: 'stale', framed: false, tag: false, drained: true });
    // A part with no value to look at keeps its frame.
    answer = { value: undefined, quality: 'disconnected', reason: 'transport' };
    await after(1000);
    expect(part()).toMatchObject({ quality: 'disconnected', framed: true, tag: false });
    answer = { value: 'running', quality: 'live' };
    await after(1000);
    expect(part()).toEqual({ quality: undefined, framed: false, tag: false, drained: false });
  });

  it('writes the time in the language of the labels it is given', async () => {
    vi.useFakeTimers({ now: new Date('2026-10-07T05:00:00Z') });
    render(
      <ViewerPage
        adapters={[new GatedAdapter()]}
        document={docWithBinding()}
        pollIntervalMs={1000}
        labels={{ lastUpdated: '갱신 {time}', time: () => '오후 2:00:00' }}
      />
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByText('갱신 오후 2:00:00')).toBeInTheDocument();
  });
});

describe('ViewerPage clock', () => {
  // The machine running the view says 05:10, but the source's timestamps — and the real time — say 05:02.
  class StaleAdapter implements Adapter {
    readonly id = 'cmms';
    resolve = vi.fn(async (): Promise<ResolvedBinding> => ({
      value: 'running',
      quality: 'stale',
      observedAt: '2026-10-07T05:00:00Z',
    }));
  }
  const clock = () => Date.parse('2026-10-07T05:02:00Z');

  it('measures how long ago a value was obtained against the clock it is given', async () => {
    vi.useFakeTimers({ now: new Date('2026-10-07T05:10:00Z') });
    render(<ViewerPage adapters={[new StaleAdapter()]} document={docWithBinding()} clock={clock} />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(frameTitle(lastViewerProps().overlays[0].content)).toMatch(/2 minutes ago\)$/);
  });

  it('tells the time of the last update by the clock it is given', async () => {
    vi.useFakeTimers({ now: new Date('2026-10-07T05:10:00Z') });
    // A value that arrived (`live`) is an update; a remembered one (`stale`) is not, so it would leave the time unset.
    const live: Adapter = { id: 'cmms', resolve: async () => ({ value: 'running', quality: 'live' }) };
    render(<ViewerPage adapters={[live]} document={docWithBinding()} pollIntervalMs={1000} clock={clock} />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    const time = new Intl.DateTimeFormat('en', { timeStyle: 'medium' }).format(clock());
    expect(screen.getByText(`Updated ${time}`)).toBeInTheDocument();
  });
});

describe('ViewerPage with a grid view', () => {
  function grid(): GridView {
    return {
      kind: 'grid',
      appearance: 'dark',
      items: [
        { id: 'pump', span: 6, widget: { type: 'uw-status', bindings: { value: { adapter: 'cmms', ref: 'k' } } } },
        { id: 'note', span: 3, spanMedium: 6, rowSpan: 2, height: 120, widget: { type: 'markdown', props: { content: 'x' } } },
        { id: 'plain', widget: { type: 'gauge' } },
      ],
    };
  }

  it('lays the items out in order in a named region, without the canvas or its pan and zoom', async () => {
    render(<ViewerPage document={grid()} adapters={[new SpyAdapter()]} ariaLabel="Line 3" />);
    const region = await screen.findByRole('region', { name: 'Line 3' });
    const items = [...region.querySelectorAll<HTMLElement>('[data-item-id]')];
    expect(items.map(item => item.dataset.itemId)).toEqual(['pump', 'note', 'plain']);
    expect(viewerProps).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Fit to view' })).not.toBeInTheDocument();
    expect(region.closest('.ub-viewer__surface')).toHaveAttribute('data-appearance', 'dark');
  });

  it('paints the surface with the skin palette backdrop, and leaves out a backdrop that is not a colour', async () => {
    const { rerender } = render(<ViewerPage document={{ ...grid(), skin: { palette: { backdrop: '#f2f0eb' } } }} adapters={[new SpyAdapter()]} ariaLabel="Line 3" />);
    const region = await screen.findByRole('region', { name: 'Line 3' });
    expect(region.closest<HTMLElement>('.ub-viewer__surface')!.style.background).toBe('rgb(242, 240, 235)');
    rerender(<ViewerPage document={{ ...grid(), skin: { palette: { backdrop: 'url(https://example.test/p.gif)' } } }} adapters={[new SpyAdapter()]} ariaLabel="Line 3" />);
    expect((await screen.findByRole('region', { name: 'Line 3' })).closest<HTMLElement>('.ub-viewer__surface')!.style.background).toBe('');
  });

  it('gives each item its spans at full and medium width — the default span 4, medium half of it rounded up', async () => {
    render(<ViewerPage document={grid()} adapters={[new SpyAdapter()]} />);
    const region = await screen.findByRole('region');
    const style = (id: string) => region.querySelector<HTMLElement>(`[data-item-id="${id}"]`)!.style;
    expect([style('pump').getPropertyValue('--_ub-span'), style('pump').getPropertyValue('--_ub-span-medium')]).toEqual(['6', '3']);
    expect([style('note').getPropertyValue('--_ub-span'), style('note').getPropertyValue('--_ub-span-medium'), style('note').height]).toEqual(['3', '6', '120px']);
    expect([style('plain').getPropertyValue('--_ub-span'), style('plain').getPropertyValue('--_ub-span-medium'), style('plain').height]).toEqual(['4', '2', '']);
    // Rows: only an item that spans more than one says so; the rule falls back to 1.
    expect([style('note').getPropertyValue('--_ub-row-span'), style('plain').getPropertyValue('--_ub-row-span')]).toEqual(['2', '']);
  });

  it('gives an element’s item its definition’s height as a floor, so it still stretches to its row and the rows it spans', async () => {
    const board: GridView = {
      kind: 'grid',
      items: [
        { id: 'table', span: 8, rowSpan: 2, widget: { type: 'element:table' } },
        { id: 'fixed', widget: { type: 'element:table' }, height: 90 },
      ],
      elements: { table: { render: 'template', template: '<table></table>', size: { width: 400, height: 240 } } },
    };
    render(<ViewerPage document={board} adapters={[]} />);
    const region = await screen.findByRole('region');
    const style = (id: string) => region.querySelector<HTMLElement>(`[data-item-id="${id}"]`)!.style;
    expect([style('table').minHeight, style('table').height]).toEqual(['240px', '']);
    // A height the author gives is kept as given.
    expect([style('fixed').minHeight, style('fixed').height]).toEqual(['', '90px']);
  });

  it('shows each item with its quality, as a canvas node does, and keeps updating it', async () => {
    const adapter = new SpyAdapter();
    adapter.resolve.mockResolvedValue({ value: undefined, quality: 'disconnected' });
    render(<ViewerPage document={grid()} adapters={[adapter]} pollIntervalMs={60_000} />);
    const region = await screen.findByRole('region');
    await waitFor(() => expect(region.querySelector('[data-item-id="pump"] [title]')).toHaveAttribute('title', expect.stringMatching(/^disconnected/)));
    expect(region.ownerDocument.querySelector('.ub-freshness')).toBeInTheDocument();
  });

  it('draws a canvas cell as a canvas board — its nodes resolved, fitted to the cell, the wheel left to the page', async () => {
    const mixed: GridView = {
      kind: 'grid',
      items: [
        { id: 'kpi', span: 3, widget: { type: 'gauge' } },
        {
          id: 'plan',
          span: 9,
          canvas: { background: { image: { src: 'plan.svg', width: 800, height: 400 } }, nodes: [{ id: 'pump', x: 10, y: 10, anchored: false, widget: { type: 'uw-status', bindings: { value: { adapter: 'cmms', ref: 'k' } } } }], connectors: [] },
        },
      ],
    };
    render(<ViewerPage document={mixed} adapters={[new SpyAdapter()]} zoomButtons />);
    await waitFor(() => expect(viewerProps).toHaveBeenCalled());
    const props = lastViewerProps();
    expect(props).toMatchObject({ wheel: 'modified', ariaLabel: 'Canvas' });
    expect(props.width).toBeUndefined();
    expect(props.overlays.map((o: { id: string }) => o.id)).toEqual(['pump']);
    await waitFor(() => expect((lastViewerProps().overlays[0].content as React.ReactElement<NodeFrameProps>).props.widget.quality).toEqual({ value: 'live' }));
    // No height of its own: the cell keeps the canvas's proportions (800 × 400 and the fit's padding around it) —
    // `cellAspectRatio`; jsdom does not keep `aspect-ratio` in a style.
    const plan = mixed.items[1] as GridCanvasItem;
    expect(cellAspectRatio({ kind: 'canvas', ...plan.canvas, nodes: [], connectors: [] })).toBeCloseTo(832 / 432);
    expect(cellAspectRatio({ kind: 'canvas', background: {}, nodes: [], connectors: [] })).toBe(2);
    expect(screen.getByRole('button', { name: 'Fit to view' })).toBeInTheDocument();
    // A canvas cell has the same menu as a canvas board.
    fireEvent.contextMenu(screen.getByTestId('viewer'));
    expect(screen.getByRole('menu', { name: 'View' })).toBeInTheDocument();
  });

  it('gives a canvas cell no menu where the host turns it off', async () => {
    const mixed: GridView = { kind: 'grid', items: [{ id: 'plan', span: 12, canvas: { background: {}, nodes: [], connectors: [] } }] };
    render(<ViewerPage document={mixed} adapters={[new SpyAdapter()]} contextMenu={false} />);
    await waitFor(() => expect(viewerProps).toHaveBeenCalled());
    expect(fireEvent.contextMenu(screen.getByTestId('viewer'))).toBe(true);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
});

describe('triggers on a grid board', () => {
  it('brings the item a trigger on open points at into view as the board is first drawn', async () => {
    const scrolled: string[] = [];
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push((this as HTMLElement).dataset.itemId ?? '');
    };
    try {
      const board: GridView = {
        kind: 'grid',
        items: [{ id: 'pump', widget: { type: 'status' } }, { id: 'valve', widget: { type: 'status' } }],
        triggers: [{ on: { event: 'open' }, do: [{ action: 'focus', node: 'valve' }] }],
      };
      render(<ViewerPage document={board} adapters={[]} />);
      await screen.findByRole('region');
      await waitFor(() => expect(scrolled).toEqual(['valve']));
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });
});

describe('onBoardState', () => {
  const stateDoc = (): GridView => ({
    kind: 'grid',
    items: [{ id: 'pump', widget: { type: 'status', bindings: { 'data.value': { adapter: 'plant', ref: 'p' } } }, states: { from: 'data.value', map: { values: { Fault: 'fault' } } } }],
  });

  it('hands the host the board state each time the board is drawn', async () => {
    const onBoardState = vi.fn();
    const plant: Adapter = { id: 'plant', resolve: async () => ({ value: 'Fault', quality: 'live' }) };
    render(<ViewerPage document={stateDoc()} adapters={[plant]} onBoardState={onBoardState} clock={() => Date.parse('2026-10-16T09:00:00Z')} />);
    await waitFor(() => expect(onBoardState).toHaveBeenCalled());
    expect(onBoardState.mock.lastCall![0]).toEqual({ evaluatedAt: '2026-10-16T09:00:00.000Z', parts: { pump: { state: 'fault', quality: 'live' } } });
  });

  it('says stale, not live, once the view has stopped updating — the state it last read stays', async () => {
    vi.useFakeTimers({ now: new Date('2026-10-16T09:00:00Z') });
    const onBoardState = vi.fn();
    let hold = false;
    const plant: Adapter = {
      id: 'plant',
      resolve: () => (hold ? new Promise<ResolvedBinding>(() => {}) : Promise.resolve({ value: 'Fault', quality: 'live' })),
    };
    render(<ViewerPage document={stateDoc()} adapters={[plant]} pollIntervalMs={1000} onBoardState={onBoardState} />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(onBoardState.mock.lastCall![0].parts.pump).toEqual({ state: 'fault', quality: 'live' });

    hold = true;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(onBoardState.mock.lastCall![0].parts.pump).toEqual({ state: 'fault', quality: 'stale' });
  });
});

describe('triggers', () => {
  it('makes a node with a click trigger a button, and hands the host the event it emits', async () => {
    const onTrigger = vi.fn();
    const board: CanvasView = {
      kind: 'canvas', background: {}, connectors: [],
      nodes: [{ id: 'pump', x: 0, y: 0, width: 100, height: 60, anchored: false, widget: { type: 'text' } }, { id: 'note', x: 200, y: 0, anchored: false, widget: { type: 'text' } }],
      triggers: [{ on: { event: 'click', node: 'pump' }, do: [{ action: 'emit', name: 'pump-details' }] }],
    };
    render(<ViewerPage adapters={[]} document={board} boardId="b1" onTrigger={onTrigger} />);
    await screen.findByTestId('viewer');
    const [pump, note] = lastViewerProps().overlays.map((o: { content: React.ReactNode }) => o.content as React.ReactElement<NodeFrameProps>);
    expect(note.props.onActivate).toBeUndefined();
    act(() => pump.props.onActivate!());
    expect(onTrigger).toHaveBeenCalledWith({ name: 'pump-details', node: 'pump', board: 'b1' });
  });
});

describe('ViewerPage with a background outside the allowed origins', () => {
  afterEach(() => setMediaOrigins(null));

  it('leaves the picture out and says why beside the view controls', async () => {
    setMediaOrigins(['self']);
    const outside: CanvasView = { ...doc(), background: { image: { src: 'https://elsewhere.example/plan.png', width: 400, height: 300 } } };
    render(<ViewerPage adapters={[]} width={400} height={300} document={outside} />);
    await screen.findByTestId('viewer');
    expect(screen.getByText(/Background image not shown/)).toBeInTheDocument();
    expect(lastViewerProps().scene.getObjects().some((o: { type: string }) => o.type === 'image')).toBe(false);
  });

  it('says nothing when the picture may be loaded', async () => {
    const inside: CanvasView = { ...doc(), background: { image: { src: 'https://elsewhere.example/plan.png', width: 400, height: 300 } } };
    render(<ViewerPage adapters={[]} width={400} height={300} document={inside} />);
    await screen.findByTestId('viewer');
    expect(screen.queryByText(/Background image not shown/)).toBeNull();
  });

  describe('leaving out the parts beyond the view (cullParts)', () => {
    const manyParts = (count: number): CanvasView => ({
      kind: 'canvas',
      background: {},
      nodes: Array.from({ length: count }, (_, i) => ({
        id: `n${i}`,
        x: i,
        y: 0,
        anchored: false,
        widget: { type: 'uw-status', bindings: { value: { adapter: 'cmms', ref: 'k' } } },
      })),
      connectors: [],
    });

    it('is off for a board of ordinary size, so a screen reader meets all of it', async () => {
      render(<ViewerPage adapters={[new SpyAdapter()]} width={400} height={300} document={manyParts(10)} />);
      await screen.findByTestId('viewer');
      expect(lastViewerProps().cullOverlays).toBe(false);
    });

    it('is on once the board has more parts than 500', async () => {
      render(<ViewerPage adapters={[new SpyAdapter()]} width={400} height={300} document={manyParts(501)} />);
      await screen.findByTestId('viewer');
      expect(lastViewerProps().cullOverlays).toBe(true);
    });

    it('takes the board size above which it starts, or true or false outright', async () => {
      const { rerender } = render(<ViewerPage adapters={[new SpyAdapter()]} width={400} height={300} document={manyParts(10)} cullParts={5} />);
      await screen.findByTestId('viewer');
      expect(lastViewerProps().cullOverlays).toBe(true);
      rerender(<ViewerPage adapters={[new SpyAdapter()]} width={400} height={300} document={manyParts(10)} cullParts={50} />);
      await waitFor(() => expect(lastViewerProps().cullOverlays).toBe(false));
      rerender(<ViewerPage adapters={[new SpyAdapter()]} width={400} height={300} document={manyParts(10)} cullParts />);
      await waitFor(() => expect(lastViewerProps().cullOverlays).toBe(true));
      rerender(<ViewerPage adapters={[new SpyAdapter()]} width={400} height={300} document={manyParts(501)} cullParts={false} />);
      await waitFor(() => expect(lastViewerProps().cullOverlays).toBe(false));
    });
  });

  describe('drawing the markers as points when too many are in view (summarizeParts)', () => {
    const marker = (i: number) => ({ id: `m${i}`, x: i, y: 0, anchored: false, widget: { type: 'element:u-board-marker', props: { tone: 'ok' } } });
    const board = (count: number): CanvasView => ({ kind: 'canvas', background: {}, nodes: Array.from({ length: count }, (_, i) => marker(i)), connectors: [] });

    it('is on by default, from 500 markers in the view', async () => {
      render(<ViewerPage adapters={[]} width={400} height={300} document={board(3)} />);
      await screen.findByTestId('viewer');
      expect(lastViewerProps().summarizeOverlays).toEqual({ above: 500 });
    });

    it('takes the number of markers above which it starts, true for always, false for never', async () => {
      const { rerender } = render(<ViewerPage adapters={[]} width={400} height={300} document={board(3)} summarizeParts={50} />);
      await screen.findByTestId('viewer');
      expect(lastViewerProps().summarizeOverlays).toEqual({ above: 50 });
      rerender(<ViewerPage adapters={[]} width={400} height={300} document={board(3)} summarizeParts />);
      await waitFor(() => expect(lastViewerProps().summarizeOverlays).toEqual({ above: 0 }));
      rerender(<ViewerPage adapters={[]} width={400} height={300} document={board(3)} summarizeParts={false} />);
      await waitFor(() => expect(lastViewerProps().summarizeOverlays).toBe(false));
    });

    it('hands each marker’s point to the viewer, and tells a screen reader in the language of the labels', async () => {
      render(<ViewerPage adapters={[]} width={400} height={300} document={board(2)} labels={{ partsSummarized: '{count} 개' }} />);
      await screen.findByTestId('viewer');
      expect(lastViewerProps().overlays.every((o: { summary?: { shape: string } }) => o.summary?.shape === 'dot')).toBe(true);
      expect(lastViewerProps().summaryLabel?.(7)).toBe('7 개');
    });
  });

  describe('input (onInput)', () => {
    const form: CanvasView = {
      kind: 'canvas',
      background: {},
      nodes: [{ id: 'order', x: 0, y: 0, anchored: false, widget: { type: 'form', props: {}, bindings: {} } }],
      connectors: [],
    };
    const frameProps = () => (lastViewerProps().overlays[0].content as React.ReactElement<NodeFrameProps>).props;

    it('tells the host what a person typed into a part or confirmed on it — the part, and the values', async () => {
      const heard = vi.fn();
      render(<ViewerPage adapters={[]} width={400} height={300} document={form} onInput={heard} />);
      await screen.findByTestId('viewer');
      frameProps().onInput!({ type: 'change', name: 'qty', value: 3 });
      frameProps().onInput!({ type: 'submit', values: { qty: 3 } });
      expect(heard.mock.calls).toEqual([[{ type: 'change', name: 'qty', value: 3, part: 'order' }], [{ type: 'submit', values: { qty: 3 }, part: 'order' }]]);
    });

    it('reaches the host’s newest function without drawing the board again', async () => {
      const first = vi.fn();
      const second = vi.fn();
      const { rerender } = render(<ViewerPage adapters={[]} width={400} height={300} document={form} onInput={first} />);
      await screen.findByTestId('viewer');
      const before = viewerProps.mock.calls.length;
      rerender(<ViewerPage adapters={[]} width={400} height={300} document={form} onInput={second} />);
      frameProps().onInput!({ type: 'submit', values: {} });
      expect(first).not.toHaveBeenCalled();
      expect(second).toHaveBeenCalledTimes(1);
      // a new function is not a new board: the overlays are the ones already drawn
      expect(lastViewerProps().overlays).toBe(viewerProps.mock.calls[before - 1]![0].overlays);
    });

    it('does not listen when the host passes none', async () => {
      render(<ViewerPage adapters={[]} width={400} height={300} document={form} />);
      await screen.findByTestId('viewer');
      expect(frameProps().onInput).toBeUndefined();
    });
  });
});
