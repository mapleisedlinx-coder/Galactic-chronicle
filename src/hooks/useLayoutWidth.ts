import { useEffect, useState } from 'react';

export function useLayoutWidth(minWidth: number) {
  const [matches, setMatches] = useState(() => window.matchMedia(`(min-width: ${minWidth}px)`).matches);
  useEffect(() => {
    const media = window.matchMedia(`(min-width: ${minWidth}px)`);
    const sync = () => setMatches(media.matches);
    media.addEventListener('change', sync);
    sync();
    return () => media.removeEventListener('change', sync);
  }, [minWidth]);
  return matches;
}
