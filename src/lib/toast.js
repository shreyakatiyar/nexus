// Tiny external toast store. Usable from anywhere (including the query client)
// and consumed in React through useSyncExternalStore.
let toasts = [];
let nextId = 1;
const listeners = new Set();

const emit = () => listeners.forEach((l) => l());

export const toastStore = {
  subscribe(l) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  getSnapshot: () => toasts,
};

export function dismissToast(id) {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

function push(type, title, description, duration = 4500) {
  // An identical toast already on screen (e.g. several failing refetches) is not stacked.
  const same = toasts.find((t) => t.type === type && t.title === title && t.description === description);
  if (same) return same.id;
  const id = nextId++;
  toasts = [...toasts.slice(-3), { id, type, title, description }];
  emit();
  if (duration) setTimeout(() => dismissToast(id), duration);
  return id;
}

export const toast = {
  success: (title, description) => push('success', title, description),
  error: (title, description) => push('error', title, description, 6500),
  info: (title, description) => push('info', title, description),
};
