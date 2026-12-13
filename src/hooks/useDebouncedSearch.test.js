import { act, renderHook } from '@testing-library/react';
import { useDebouncedSearch } from './useDebouncedSearch';

describe('useDebouncedSearch', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('commits once, after the pause, with the final value', () => {
    const onCommit = vi.fn();
    const { result } = renderHook(() => useDebouncedSearch('', onCommit, 300));
    for (const v of ['a', 'av', 'ave']) {
      act(() => { result.current[1](v); });
      act(() => { vi.advanceTimersByTime(100); });
    }
    expect(onCommit).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(300); });
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith('ave');
  });

  it('follows external changes (Clear filters) without re-committing them', () => {
    const onCommit = vi.fn();
    const { result, rerender } = renderHook(({ url }) => useDebouncedSearch(url, onCommit, 300), { initialProps: { url: 'abc' } });
    expect(result.current[0]).toBe('abc');
    rerender({ url: '' });
    expect(result.current[0]).toBe('');
    act(() => { vi.advanceTimersByTime(1000); });
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('does not overwrite typing when its own commit comes back from the URL', () => {
    const onCommit = vi.fn();
    const { result, rerender } = renderHook(({ url }) => useDebouncedSearch(url, onCommit, 300), { initialProps: { url: '' } });
    act(() => { result.current[1]('ab'); });
    act(() => { vi.advanceTimersByTime(300); }); // 'ab' is committed to the URL
    act(() => { result.current[1]('abc'); });    // user keeps typing before the URL round-trips
    rerender({ url: 'ab' });                  // the earlier commit arrives
    expect(result.current[0]).toBe('abc');
  });
});
