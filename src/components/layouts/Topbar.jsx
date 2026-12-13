import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { LogOut, Menu, Monitor, Moon, Sun, User } from 'lucide-react';
import { Avatar, Badge, Button, Dropdown, DropdownItem } from '@/components/ui';
import { selectTheme, setMobileNav, setTheme } from '@/app/store/ui.slice';
import { ROUTES } from '@/constants/routes';
import { ROLE_LABELS } from '@/constants/roles';
import { useAuth } from '@/features/auth/useAuth';
import { ChaosMenu } from './ChaosMenu';
import { NotificationBell } from './NotificationBell';

const THEMES = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

export function ThemeMenu() {
  const dispatch = useDispatch();
  const theme = useSelector(selectTheme);
  const Current = THEMES.find((t) => t.value === theme)?.icon ?? Monitor;
  return (
    <Dropdown
      trigger={(p) => (
        <Button variant="ghost" size="icon" aria-label="Change theme" {...p}><Current className="size-[18px]" /></Button>
      )}
    >
      {(close) => THEMES.map(({ value, label, icon }) => (
        <DropdownItem
          key={value}
          icon={icon}
          className={theme === value ? 'bg-surface-muted font-medium' : ''}
          onClick={() => { dispatch(setTheme(value)); close(); }}
        >
          {label}
        </DropdownItem>
      ))}
    </Dropdown>
  );
}

export function Topbar() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  return (
    <header className="pt-safe sticky top-0 z-30 border-b border-border bg-surface/85 backdrop-blur">
      <div className="flex h-16 items-center gap-2 px-4 sm:px-6">
        <Button
          variant="ghost" size="icon" className="md:hidden"
          aria-label="Open navigation" onClick={() => dispatch(setMobileNav(true))}
        >
          <Menu className="size-5" />
        </Button>
        <div className="flex-1" />
        <ChaosMenu />
        <ThemeMenu />
        <NotificationBell />
        <Dropdown
          trigger={(p) => (
            <button {...p} className="ml-1 flex items-center gap-2 rounded-full p-0.5 hover:bg-surface-muted" aria-label="Account menu">
              <Avatar name={user?.name} />
            </button>
          )}
        >
          {(close) => (
            <>
              <div className="border-b border-border px-3 py-2.5">
                <p className="truncate text-sm font-medium">{user?.name}</p>
                <p className="truncate text-xs text-muted">{user?.email}</p>
                <Badge tone="brand" className="mt-1.5">{ROLE_LABELS[user?.role]}</Badge>
              </div>
              <DropdownItem icon={User} onClick={() => { close(); navigate(ROUTES.settings); }}>Profile</DropdownItem>
              <DropdownItem icon={LogOut} danger onClick={() => { close(); signOut(); }}>Sign out</DropdownItem>
            </>
          )}
        </Dropdown>
      </div>
    </header>
  );
}
