import { createSlice } from '@reduxjs/toolkit';

const KEY = 'nexus.tables';
const defaults = {
  // Per-table preferences that should survive reloads: which columns show, and rows per page.
  users: { columnVisibility: { email: false, department: false, lastActiveAt: false }, pageSize: 25 },
};

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return saved ? { users: { ...defaults.users, ...saved.users } } : defaults;
  } catch {
    return defaults;
  }
}

const tablesSlice = createSlice({
  name: 'tables',
  initialState: load(),
  reducers: {
    columnVisibilityChanged: (s, { payload: { table, visibility } }) => { s[table].columnVisibility = visibility; },
    pageSizeChanged: (s, { payload: { table, pageSize } }) => { s[table].pageSize = pageSize; },
  },
});

export const { columnVisibilityChanged, pageSizeChanged } = tablesSlice.actions;
export const selectTablePrefs = (table) => (s) => s.tables[table];
export const TABLES_STORAGE_KEY = KEY;
export default tablesSlice.reducer;
