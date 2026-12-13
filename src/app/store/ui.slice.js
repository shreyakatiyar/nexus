import { createSlice } from '@reduxjs/toolkit';

const THEME_KEY = 'nexus.theme';
const SIDEBAR_KEY = 'nexus.sidebarCollapsed';

const read = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
};

const uiSlice = createSlice({
  name: 'ui',
  initialState: {
    theme: read(THEME_KEY, 'system'), // 'light' | 'dark' | 'system'
    sidebarCollapsed: read(SIDEBAR_KEY, false),
    mobileNavOpen: false,
  },
  reducers: {
    setTheme: (s, a) => { s.theme = a.payload; },
    toggleSidebar: (s) => { s.sidebarCollapsed = !s.sidebarCollapsed; },
    setMobileNav: (s, a) => { s.mobileNavOpen = a.payload; },
  },
});

export const { setTheme, toggleSidebar, setMobileNav } = uiSlice.actions;
export const selectTheme = (s) => s.ui.theme;
export const selectSidebarCollapsed = (s) => s.ui.sidebarCollapsed;
export const selectMobileNavOpen = (s) => s.ui.mobileNavOpen;
export const UI_STORAGE_KEYS = { THEME_KEY, SIDEBAR_KEY };
export default uiSlice.reducer;
