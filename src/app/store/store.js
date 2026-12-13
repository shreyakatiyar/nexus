import { configureStore, createListenerMiddleware, isAnyOf } from '@reduxjs/toolkit';
import authReducer from '@/features/auth/auth.slice';
import tablesReducer, { TABLES_STORAGE_KEY, columnVisibilityChanged, pageSizeChanged } from './tables.slice';
import uiReducer, { setTheme, toggleSidebar, UI_STORAGE_KEYS } from './ui.slice';

// Persist selected UI preferences without coupling reducers to localStorage.
const persist = createListenerMiddleware();
persist.startListening({
  matcher: isAnyOf(columnVisibilityChanged, pageSizeChanged),
  effect: (_action, api) => {
    try { localStorage.setItem(TABLES_STORAGE_KEY, JSON.stringify(api.getState().tables)); } catch { /* ignore */ }
  },
});
persist.startListening({
  matcher: isAnyOf(setTheme, toggleSidebar),
  effect: (_action, api) => {
    const { ui } = api.getState();
    try {
      localStorage.setItem(UI_STORAGE_KEYS.THEME_KEY, JSON.stringify(ui.theme));
      localStorage.setItem(UI_STORAGE_KEYS.SIDEBAR_KEY, JSON.stringify(ui.sidebarCollapsed));
    } catch { /* storage unavailable (private mode) */ }
  },
});

export const store = configureStore({
  reducer: { ui: uiReducer, auth: authReducer, tables: tablesReducer },
  middleware: (getDefault) => getDefault().prepend(persist.middleware),
});
