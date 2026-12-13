import { createContext, useContext } from 'react';

// Row menus live in module-level column definitions, so page-level actions (open the edit
// drawer, ask for delete confirmation) reach them through context instead of props.
const noop = () => {};
export const UsersActionsContext = createContext({ onEdit: noop, onDelete: noop, onToggleStatus: noop });
export const useUsersActions = () => useContext(UsersActionsContext);
