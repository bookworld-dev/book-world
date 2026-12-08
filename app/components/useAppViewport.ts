import { useEffect, useRef } from 'react';
import { isNarrowView } from './narrow';

const VIEWPORT_HEIGHT = '--viewport-height';
const VIEWPORT_TOP = '--viewport-top';

export const useAppViewport = (onResize?: () => void) => {
  const onResizeRef = useRef(onResize);

  useEffect(() => {
    onResizeRef.current = onResize;
  }, [onResize]);

  useEffect(() => {
    const root = document.documentElement;
    const sync = () => {
      const viewport = window.visualViewport;
      if (isNarrowView() && viewport) {
        root.style.setProperty(VIEWPORT_HEIGHT, `${viewport.height}px`);
        root.style.setProperty(VIEWPORT_TOP, `${viewport.offsetTop}px`);
      } else {
        root.style.removeProperty(VIEWPORT_HEIGHT);
        root.style.removeProperty(VIEWPORT_TOP);
      }
      onResizeRef.current?.();
    };
    sync();
    window.visualViewport?.addEventListener('resize', sync);
    window.visualViewport?.addEventListener('scroll', sync);
    window.addEventListener('resize', sync);
    return () => {
      window.visualViewport?.removeEventListener('resize', sync);
      window.visualViewport?.removeEventListener('scroll', sync);
      window.removeEventListener('resize', sync);
      root.style.removeProperty(VIEWPORT_HEIGHT);
      root.style.removeProperty(VIEWPORT_TOP);
    };
  }, []);
};
