import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { DESC_FADE_MS, DETAILS_MARGIN, SHIFT_MS } from '../constants';
import { IDLE_EXPAND, type ExpandVisual } from '../types';

export function useBookExpand(expanded: boolean, bookId?: string, description?: string | null) {
  const [expand, setExpand] = useState<ExpandVisual>(IDLE_EXPAND);
  const detailsInnerRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const readMoreRef = useRef<HTMLButtonElement>(null);
  const lastShiftRef = useRef(0);
  const expandVisualRef = useRef(expand);

  useLayoutEffect(() => {
    expandVisualRef.current = expand;
  }, [expand]);

  const measureShift = useCallback(() => {
    const fullHeight = detailsInnerRef.current?.scrollHeight ?? 120;
    const preview = previewRef.current;
    const previewHeight = preview?.offsetHeight || 72;
    const previewMargin = preview ? parseFloat(getComputedStyle(preview).marginTop) || 0 : 12;
    return Math.max(0, fullHeight + DETAILS_MARGIN - previewHeight - previewMargin);
  }, []);

  const resetExpand = useCallback(() => {
    setExpand(IDLE_EXPAND);
    lastShiftRef.current = 0;
  }, []);

  useEffect(() => {
    let cancelled = false;
    const timers: number[] = [];
    let raf = 0;

    if (expanded) {
      raf = window.requestAnimationFrame(() => {
        if (cancelled) return;
        setExpand({ ...IDLE_EXPAND, readMoreFaded: true });
        const shift = measureShift();
        lastShiftRef.current = shift;
        setExpand((prev) => ({ ...prev, shift, instant: false }));
        timers.push(window.setTimeout(() => {
          if (cancelled) return;
          setExpand({
            detailsMounted: true,
            detailsVisible: false,
            readMoreFaded: true,
            readMoreCollapsed: true,
            shift: 0,
            instant: true,
          });
          requestAnimationFrame(() => {
            if (cancelled) return;
            setExpand((prev) => ({ ...prev, instant: false, detailsVisible: true }));
          });
        }, SHIFT_MS));
      });
    } else {
      const visual = expandVisualRef.current;
      const needsClose =
        visual.detailsMounted ||
        visual.detailsVisible ||
        visual.shift > 0 ||
        visual.readMoreFaded;

      if (!needsClose) return () => undefined;

      if (visual.detailsMounted || visual.detailsVisible) {
        raf = window.requestAnimationFrame(() => {
          if (cancelled) return;
          setExpand((prev) => ({ ...prev, detailsVisible: false }));
        });
        timers.push(window.setTimeout(() => {
          if (cancelled) return;
          const shift = lastShiftRef.current || measureShift();
          setExpand({
            detailsMounted: false,
            detailsVisible: false,
            readMoreFaded: true,
            readMoreCollapsed: false,
            shift,
            instant: true,
          });
          requestAnimationFrame(() => {
            if (cancelled) return;
            setExpand((prev) => ({
              ...prev,
              instant: false,
              shift: 0,
              readMoreFaded: false,
            }));
          });
        }, DESC_FADE_MS));
      } else {
        raf = window.requestAnimationFrame(() => {
          if (cancelled) return;
          setExpand((prev) => ({
            ...prev,
            shift: 0,
            readMoreFaded: false,
            readMoreCollapsed: false,
          }));
        });
      }
    }

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf);
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [expanded, bookId, description, measureShift]);

  return {
    expand,
    resetExpand,
    detailsInnerRef,
    previewRef,
    readMoreRef,
  };
}
