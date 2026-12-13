import { dismissToast, toast, toastStore } from './toast';

describe('toast store', () => {
  afterEach(() => toastStore.getSnapshot().forEach((t) => dismissToast(t.id)));

  it('does not stack identical toasts (e.g. several failing refetches)', () => {
    const a = toast.error('Could not refresh data', 'Offline');
    const b = toast.error('Could not refresh data', 'Offline');
    expect(b).toBe(a);
    expect(toastStore.getSnapshot()).toHaveLength(1);
    toast.error('Could not refresh data', 'Different reason');
    expect(toastStore.getSnapshot()).toHaveLength(2);
  });
  it('keeps at most four toasts on screen', () => {
    for (let i = 0; i < 8; i++) toast.info(`n${i}`);
    expect(toastStore.getSnapshot().length).toBeLessThanOrEqual(4);
  });
});
