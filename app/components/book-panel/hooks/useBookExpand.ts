import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { isNarrowView } from '@/app/components/narrow';
import { IDLE_EXPAND, type ExpandVisual } from '../types';
import {
  COLLAPSE_DETAILS_EXIT_MS,
  DESKTOP_EXPAND_DETAILS_DELAY_MS,
  DESKTOP_EXPAND_DURATION_MS,
} from '../constants';
import { desktopExpandedPanelHeight, fitExpandedDetails, measureExpand, runSequence } from '../utils';

const OPENED: ExpandVisual = {
  detailsMounted: true,
  detailsVisible: true,
  readMoreFaded: true,
  collapsing: false,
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
  collapsing: false,
  shift: 0,
  instant: false,
};

const COLLAPSING: ExpandVisual = {
  detailsMounted: true,
  detailsVisible: false,
  readMoreFaded: false,
  collapsing: true,
  shift: 0,
  instant: false,
};

const COLLAPSING_PREVIEW: ExpandVisual = {
  ...COLLAPSING,
  detailsMounted: false,
};

type BookExpandOptions = {
  leaving?: boolean;
};

export const useBookExpand = (
  expanded: boolean,
  resetKey: number,
  { leaving = false }: BookExpandOptions = {},
) => {
  const [expand, setExpand] = useState<ExpandVisual>(IDLE_EXPAND);
  const [shownKey, setShownKey] = useState(resetKey);
  const [detailsMaxHeight, setDetailsMaxHeight] = useState<number | null>(null);
  const [panelLayoutHeight, setPanelLayoutHeight] = useState<number | null>(null);
  const [layoutInstant, setLayoutInstant] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const detailsInnerRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const collapsedPanelHeightRef = useRef<number | null>(null);

  if (shownKey !== resetKey) {
    setShownKey(resetKey);
    setExpand(IDLE_EXPAND);
    setPanelLayoutHeight(null);
    collapsedPanelHeightRef.current = null;
  }

  const prepareOpenLayout = () => {
    const panel = panelRef.current;
    const details = detailsInnerRef.current;
    if (details) details.scrollTop = 0;
    const { shift, detailsHeight } = measureExpand(panel, details, previewRef.current);
    setDetailsMaxHeight(detailsHeight);
    return { panel, shift };
  };

  const collapseTailMs = DESKTOP_EXPAND_DURATION_MS - COLLAPSE_DETAILS_EXIT_MS;
  const collapseTailSteps = (onIdle: () => void) => [
    { after: COLLAPSE_DETAILS_EXIT_MS, run: () => setExpand(COLLAPSING_PREVIEW) },
    { after: collapseTailMs, run: onIdle },
  ];

  const open = () => {
    if (!isNarrowView()) {
      return runSequence([
        {
          after: 'frame',
          run: () => {
            const { panel } = prepareOpenLayout();
            if (panel) {
              collapsedPanelHeightRef.current = panel.offsetHeight;
              setPanelLayoutHeight(panel.offsetHeight);
            }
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
          const { shift } = prepareOpenLayout();
          setExpand(mounting(shift));
        },
      },
      { after: 'frame', run: () => setExpand(OPENED) },
    ]);
  };

  const releasePanelHeight = () => {
    if (isNarrowView()) return;

    setLayoutInstant(true);
    setPanelLayoutHeight(null);
    requestAnimationFrame(() => setLayoutInstant(false));
  };

  const close = () => {
    if (!expand.detailsMounted) {
      setPanelLayoutHeight(null);
      setExpand(IDLE_EXPAND);
      return () => {};
    }

    const finishCollapse = () => {
      setExpand(IDLE_EXPAND);
      requestAnimationFrame(() => releasePanelHeight());
    };

    const startClose = () => {
      setDetailsMaxHeight(null);
      setExpand(COLLAPSING);
    };

    if (!isNarrowView()) {
      return runSequence([
        {
          after: 'frame',
          run: () => {
            const panel = panelRef.current;
            const target = collapsedPanelHeightRef.current;
            if (panel) setPanelLayoutHeight(panel.offsetHeight);
            startClose();
            if (target !== null) {
              requestAnimationFrame(() => setPanelLayoutHeight(target));
            }
          },
        },
        ...collapseTailSteps(finishCollapse),
      ]);
    }

    return runSequence([
      { after: 'frame', run: startClose },
      ...collapseTailSteps(() => setExpand(IDLE_EXPAND)),
    ]);
  };

  const animate = useEffectEvent((toOpen: boolean) => (toOpen ? open() : close()));

  useLayoutEffect(() => {
    if (!expanded || isNarrowView()) return;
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
  }, [expanded, resetKey]);

  useEffect(() => {
    if (leaving) return;
    return animate(expanded);
  }, [expanded, resetKey, leaving]);

  return {
    expand,
    detailsMaxHeight,
    panelLayoutHeight,
    layoutInstant,
    panelRef,
    detailsInnerRef,
    previewRef,
  };
};