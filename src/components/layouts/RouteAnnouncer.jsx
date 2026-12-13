import { useEffect, useRef, useState } from 'react';
import { useLocation, useMatches } from 'react-router-dom';

const SUFFIX = 'Nexus';

/**
 * After each navigation: update the document title, announce the new page to screen readers
 * and move focus to the main region, so keyboard and assistive-technology users are not left
 * on a link that no longer exists. Skipped on the first render (the browser handles that).
 */
export function RouteAnnouncer({ mainRef }) {
  const { pathname } = useLocation();
  const matches = useMatches();
  const title = [...matches].reverse().find((m) => m.handle?.title)?.handle.title;
  const [message, setMessage] = useState('');
  const first = useRef(true);

  useEffect(() => {
    document.title = title ? `${title} · ${SUFFIX}` : SUFFIX;
    if (first.current) { first.current = false; return; }
    setMessage(title ? `Navigated to ${title}` : '');
    mainRef.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [pathname, title, mainRef]);

  return <div aria-live="polite" role="status" className="sr-only">{message}</div>;
}
