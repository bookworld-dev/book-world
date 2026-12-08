import { useEffect, useState } from 'react';

/** Phone layout width. CSS media queries cannot read this, so each `@media (max-width: 640px)` must use the same value. */
export const NARROW_MAX_WIDTH_PX = 640;

const NARROW_VIEW_QUERY = `(max-width: ${NARROW_MAX_WIDTH_PX}px)`;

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
