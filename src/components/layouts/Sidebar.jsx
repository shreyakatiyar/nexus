import { memo } from 'react';
import { NavLink } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { cn } from '@/utils/cn';
import { Overlay } from '@/components/ui';
import {
  selectMobileNavOpen, selectSidebarCollapsed, setMobileNav, toggleSidebar,
} from '@/app/store/ui.slice';
import { selectPermissions } from '@/features/auth/auth.slice';
import { hasPermission } from '@/features/auth/permissions';
import { prefetchRoute } from '@/app/router/pages';
import { DEV_NAV_ITEMS, NAV_ITEMS } from './navigation';

function Brand({ nameClass = '' }) {
  return (
    <div className="flex h-16 shrink-0 items-center gap-2.5 px-4">
      <img src="/favicon.svg" alt="" className="size-8 shrink-0" />
      <span className={cn('text-lg font-semibold tracking-tight', nameClass)}>Nexus</span>
    </div>
  );
}

/**
 * mode "mobile": always full width with labels.
 * mode "desktop": icon rail on tablet (md), full on lg unless the user collapsed it.
 */
const NavList = memo(function NavList({ mode, collapsed, onNavigate }) {
  const labelCls = mode === 'mobile' ? '' : collapsed ? 'hidden' : 'hidden lg:inline';
  const granted = useSelector(selectPermissions);
  const items = [...NAV_ITEMS.filter((i) => hasPermission(granted, i.permission)), ...(import.meta.env.DEV ? DEV_NAV_ITEMS : [])];
  return (
    <nav aria-label="Main" className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
      {items.map(({ label, to, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          onMouseEnter={() => prefetchRoute(to)}
          onFocus={() => prefetchRoute(to)}
          title={label}
          className={({ isActive }) => cn(
            'flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors',
            isActive ? 'bg-brand-soft text-brand' : 'text-muted hover:bg-surface-muted hover:text-fg',
            mode === 'desktop' && 'justify-center',
            mode === 'desktop' && !collapsed && 'lg:justify-start',
          )}
        >
          <Icon className="size-[18px] shrink-0" aria-hidden />
          <span className={cn('truncate', labelCls)}>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
});

export function Sidebar() {
  const dispatch = useDispatch();
  const collapsed = useSelector(selectSidebarCollapsed);
  const mobileOpen = useSelector(selectMobileNavOpen);
  const closeMobile = () => dispatch(setMobileNav(false));

  return (
    <>
      <aside
        className={cn(
          'sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border bg-surface transition-[width] duration-200 md:flex',
          collapsed ? 'w-16' : 'w-16 lg:w-64',
        )}
      >
        <Brand nameClass={collapsed ? 'hidden' : 'hidden lg:inline'} />
        <NavList mode="desktop" collapsed={collapsed} />
        <div className="hidden border-t border-border p-3 lg:block">
          <button
            onClick={() => dispatch(toggleSidebar())}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="flex h-9 w-full items-center gap-3 rounded-lg px-3 text-sm text-muted transition-colors hover:bg-surface-muted hover:text-fg"
          >
            {collapsed ? <PanelLeftOpen className="mx-auto size-[18px]" /> : <><PanelLeftClose className="size-[18px]" /> Collapse</>}
          </button>
        </div>
      </aside>

      <Overlay open={mobileOpen} onClose={closeMobile} variant="drawer-left" label="Navigation">
        <Brand />
        <NavList mode="mobile" onNavigate={closeMobile} />
      </Overlay>
    </>
  );
}
