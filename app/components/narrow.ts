import { useEffect, useState } from 'react';

const NARROW_VIEW_QUERY = '(max-width: 640px)';

export const isNarrowView = () =>
  typeof window !== 'undefined' && window.matchMedia(NARROW_VIEW_QUERY).matches;

export const useNarrowView = () => {
  const [narrow, setNarrow] = useState(() => isNarrowView());

  useEffect(() => {
    const query = window.matchMedia(NARROW_VIEW_QUERY);
    const onChange = () => setNarrow(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  return narrow;
};
