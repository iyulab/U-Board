import { useSyncExternalStore } from 'react';

/**
 * The widget library keeps `chart.*` behind its own entry (`@iyulab/u-widgets/charts` — the chart engine is most of
 * its weight), and a `chart.*` widget draws nothing until that entry has registered. The entry is fetched when a
 * board names a chart, not when this module is read: a board without one never pays for it.
 *
 * `needChartEntry` is idempotent and cheap. A chart drawn before the entry arrives waits in its place, as a part whose
 * values have not come does (`useChartEntryComing`). The library's «module not loaded» card, which names the import, is
 * for whoever builds the page: it is shown when the load failed.
 */
let loading: Promise<unknown> | undefined;
let state: 'idle' | 'coming' | 'loaded' | 'failed' = 'idle';
let retryAt = 0;
const listeners = new Set<() => void>();

/** How long a failed load is left before a chart drawn asks for it again. */
const RETRY_MS = 5000;

function settle(next: typeof state) {
  state = next;
  for (const listener of listeners) listener();
}

/** Whether the page has the entry already, whoever loaded it — an app may import it beside the viewer. */
const registered = () => typeof customElements !== 'undefined' && customElements.get('uw-chart') !== undefined;

/** Whether a widget type is one the chart entry draws. */
export function isChartType(type: string): boolean {
  return type.startsWith('chart.');
}

/** Starts loading the chart entry if `types` hold a chart and it is not already loading or loaded. */
export function needChartEntry(types: Iterable<string>): void {
  if (loading || Date.now() < retryAt) return;
  for (const type of types) {
    if (!isChartType(type)) continue;
    if (state === 'idle') state = 'coming';
    // A failed fetch is tried again by a chart drawn later, its card standing meanwhile.
    loading = import('@iyulab/u-widgets/charts').then(
      () => settle('loaded'),
      () => {
        loading = undefined;
        retryAt = Date.now() + RETRY_MS;
        settle('failed');
      }
    );
    return;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Whether the chart entry is on its way, so a chart cannot be drawn yet but will be. */
export function useChartEntryComing(): boolean {
  return useSyncExternalStore(subscribe, () => state === 'coming' && !registered(), () => false);
}
