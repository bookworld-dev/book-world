import { useEffect, useRef } from 'react';
import { isNarrowView, NARROW_MAX_WIDTH_PX } from './narrow';
import { syncAppViewportCss } from './appViewport';

export const useAppViewport = (narrow: boolean, onResize?: () => void) => {
  const onResizeRef = useRef(onResize);
  const frameRef = useRef(0);

  useEffect(() => {
    onResizeRef.current = onResize;
  }, [onResize]);

  useEffect(() => {
    const sync = () => {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = requestAnimationFrame(() => {
        syncAppViewportCss(narrow);
        onResizeRef.current?.();
      });
    };

    sync();
    const query = window.matchMedia(`(max-width: ${NARROW_MAX_WIDTH_PX}px)`);
    query.addEventListener('change', sync);
    window.visualViewport?.addEventListener('resize', sync);
    window.visualViewport?.addEventListener('scroll', sync);
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
    window.addEventListener('pageshow', sync);

    return () => {
      cancelAnimationFrame(frameRef.current);
      query.removeEventListener('change', sync);
      window.visualViewport?.removeEventListener('resize', sync);
      window.visualViewport?.removeEventListener('scroll', sync);
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
      window.removeEventListener('pageshow', sync);
      syncAppViewportCss(isNarrowView());
    };
  }, [narrow]);
};