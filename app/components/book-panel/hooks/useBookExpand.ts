import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { isNarrowView } from '@/app/components/narrow';
import { IDLE_EXPAND, type ExpandVisual } from '../types';
import { DESKTOP_EXPAND_DETAILS_DELAY_MS, OVERLAY_FADE_OUT_MS } from '../constants';
import { desktopExpandedPanelHeight, fitExpandedDetails, measureExpand, runSequence } from '../utils';

const OPENED: ExpandVisual = {
  detailsMounted: true,
  detailsVisible: true,
  readMoreFaded: true,
  readMoreCollapsed: true,
  overlayFading: false,
  shift: 0,
  instant: false,
};
const mounting = (shift: number): ExpandVisual => ({
  ...OPENED,
  detailsVisible: false,
  shift: -shift,
  instant: shift !== 0,
});

const EXPANDING_LAYOUT: ExpandVisual = {
  detailsMounted: true,
  detailsVisible: false,
  readMoreFaded: true,
  readMoreCollapsed: true,
  overlayFading: false,
  shift: 0,
  instant: false,
};

const OVERLAY_FADING: ExpandVisual = {
  detailsMounted: true,
  detailsVisible: true,
  readMoreFaded: true,
  readMoreCollapsed: true,
  overlayFading: true,
  shift: 0,
  instant: false,
};

type BookExpandOptions = {
  startExpanded?: boolean;
  leaving?: boolean;
};

export const useBookExpand = (
  expanded: boolean,
  resetKey: number,
  { startExpanded = false, leaving = false }: BookExpandOptions = {},
) => {
  const openNow = startExpanded && expanded;
  const [expand, setExpand] = useState<ExpandVisual>(openNow ? OPENED : IDLE_EXPAND);
  const [shownKey, setShownKey] = useState(resetKey);
  const [detailsMaxHeight, setDetailsMaxHeight] = useState<number | null>(null);
  const [panelLayoutHeight, setPanelLayoutHeight] = useState<number | null>(null);
  const [reenterKey, setReenterKey] = useState(0);
  const [layoutInstant, setLayoutInstant] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const detailsInnerRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const openShift = useRef(0);
  const collapsedPanelHeightRef = useRef<number | null>(null);

  if (shownKey !== resetKey) {
    setShownKey(resetKey);
    setExpand(openNow ? OPENED : IDLE_EXPAND);
    setPanelLayoutHeight(null);
    collapsedPanelHeightRef.current = null;
  }

  const open = () => {
    if (!isNarrowView()) {
      return runSequence([
        {
          after: 'frame',
          run: () => {
            const panel = panelRef.current;
            const details = detailsInnerRef.current;
            if (details) details.scrollTop = 0;
            if (panel) {
              collapsedPanelHeightRef.current = panel.offsetHeight;
              setPanelLayoutHeight(panel.offsetHeight);
            }
            const { shift, detailsHeight } = measureExpand(panel, details, previewRef.current);
            openShift.current = shift;
            setDetailsMaxHeight(detailsHeight);
            setExpand(EXPANDING_LAYOUT);
          },
        },
        {
          after: 'frame',
          run: () => {
            if (panelRef.current) {
              setPanelLayoutHeight(desktopExpandedPanelHeight(panelRef.current));
            }
          },
        },
        { after: DESKTOP_EXPAND_DETAILS_DELAY_MS, run: () => setExpand(OPENED) },
      ]);
    }

    return runSequence([
      {
        after: 'frame',
        run: () => {
          const panel = panelRef.current;
          const details = detailsInnerRef.current;
          if (details) details.scrollTop = 0;
          const { shift, detailsHeight } = measureExpand(panel, details, previewRef.current);
          openShift.current = shift;
          setDetailsMaxHeight(detailsHeight);
          setExpand(mounting(shift));
        },
      },
      { after: 'frame', run: () => setExpand(OPENED) },
    ]);
  };

  const close = () => {
    if (!expand.detailsMounted) {
      setPanelLayoutHeight(null);
      setExpand(IDLE_EXPAND);
      return () => {};
    }

    return runSequence([
      { after: 'frame', run: () => setExpand(OVERLAY_FADING) },
      {
        after: OVERLAY_FADE_OUT_MS,
        run: () => {
          setLayoutInstant(true);
          setPanelLayoutHeight(null);
          setDetailsMaxHeight(null);
          setReenterKey((key) => key + 1);
          setExpand(IDLE_EXPAND);
        },
      },
      { after: 'frame', run: () => setLayoutInstant(false) },
    ]);
  };

  const animate = useEffectEvent((toOpen: boolean) => (toOpen ? open() : close()));

  useLayoutEffect(() => {
    if (!openNow && (!expanded || isNarrowView())) return;
    const panel = panelRef.current;
    const details = detailsInnerRef.current;
    if (!panel || !details) return;

    const fit = () => {
      const next = Math.round(fitExpandedDetails(panel, details));
      setDetailsMaxHeight((current) => (current === next ? current : next));
    };

    details.scrollTop = 0;
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(panel);
    return () => observer.disconnect();
  }, [openNow, expanded, resetKey]);

  useEffect(() => {
    if (openNow || leaving) return;
    return animate(expanded);
  }, [expanded, resetKey, openNow, leaving]);

  return {
    expand,
    detailsMaxHeight,
    panelLayoutHeight,
    reenterKey,
    layoutInstant,
    panelRef,
    detailsInnerRef,
    previewRef,
  };
};
