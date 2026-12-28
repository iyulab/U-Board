import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';

const loaded = vi.fn();
vi.mock('@iyulab/u-widgets/charts', () => {
  loaded();
  return {};
});

beforeEach(() => {
  loaded.mockClear();
  vi.resetModules();
});

async function entry() {
  return import('./chart-entry.js');
}

describe('chart entry', () => {
  it('is not loaded by reading the module, nor by a board without a chart', async () => {
    const { needChartEntry } = await entry();
    needChartEntry(['metric', 'table', 'status-card']);
    await Promise.resolve();
    expect(loaded).not.toHaveBeenCalled();
  });

  it('is loaded once, when a chart is named', async () => {
    const { needChartEntry } = await entry();
    needChartEntry(['metric', 'chart.bar']);
    needChartEntry(['chart.line']);
    needChartEntry(['chart.gantt']);
    await vi.waitFor(() => expect(loaded).toHaveBeenCalledTimes(1));
  });

  it('is on its way from the moment a chart is named until it has loaded', async () => {
    const { needChartEntry, useChartEntryComing } = await entry();
    const { result, rerender } = renderHook(() => useChartEntryComing());
    expect(result.current).toBe(false);
    needChartEntry(['chart.line']);
    rerender();
    expect(result.current).toBe(true);
    await vi.waitFor(() => expect(result.current).toBe(false));
  });

  it('is not on its way once its load failed, nor asked for again at once', async () => {
    const failed = vi.fn();
    vi.doMock('@iyulab/u-widgets/charts', () => {
      failed();
      throw new Error('offline');
    });
    const { needChartEntry, useChartEntryComing } = await entry();
    needChartEntry(['chart.line']);
    const { result } = renderHook(() => useChartEntryComing());
    expect(result.current).toBe(true);
    await vi.waitFor(() => expect(result.current).toBe(false));
    const calls = failed.mock.calls.length;
    expect(calls).toBeGreaterThan(0);
    needChartEntry(['chart.line']);
    await Promise.resolve();
    expect(result.current).toBe(false);
    expect(failed).toHaveBeenCalledTimes(calls);
    vi.doUnmock('@iyulab/u-widgets/charts');
  });

  it('knows a chart type by its family', async () => {
    const { isChartType } = await entry();
    expect(isChartType('chart.heatmap')).toBe(true);
    expect(isChartType('chart')).toBe(false);
    expect(isChartType('metric')).toBe(false);
  });
});
