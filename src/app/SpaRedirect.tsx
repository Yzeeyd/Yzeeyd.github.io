import { useEffect } from 'react';
import { useNavigate } from 'react-router';

/**
 * GitHub Pages serves 404.html (a copy of index.html) for deep links that
 * have no pre-rendered file. The app boots there with the real URL intact,
 * so nothing needs rewriting — except legacy "?/path" style links, which we
 * normalise here for robustness.
 */
export function SpaRedirect() {
  const navigate = useNavigate();
  useEffect(() => {
    const { search, hash } = window.location;
    if (search.startsWith('?/')) {
      const [path, ...rest] = search.slice(2).split('&');
      const target = `/${(path ?? '').replace(/~and~/g, '&')}${rest.length ? `?${rest.join('&').replace(/~and~/g, '&')}` : ''}${hash}`;
      navigate(target, { replace: true });
    }
  }, [navigate]);
  return null;
}
