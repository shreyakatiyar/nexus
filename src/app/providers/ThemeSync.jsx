import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { selectTheme } from '@/app/store/ui.slice';

/** Keeps the <html> "dark" class in sync with the theme preference (and the OS when "system"). */
export function ThemeSync() {
  const theme = useSelector(selectTheme);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches);
      document.documentElement.classList.toggle('dark', dark);
    };
    apply();
    if (theme !== 'system') return;
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);

  return null;
}
