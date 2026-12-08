import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { IDLE_EXPAND, type ExpandVisual } from '../types';
import { fitExpandedDetails, measureExpand, runSequence } from '../utils';

const OPENED: ExpandVisual = {
  detailsMounted: true,
  detailsVisible: true,
  readMoreFaded: true,
  readMoreCollapsed: true,
  shift: 0,
  instant: false,
};
const LAYOUT_MS = 550;

const mounting = (): ExpandVisual => ({
  ...IDLE_EXPAND,
  detailsMounted: true,
  detailsVisible: false,
  readMoreFaded: true,
  instant: true,
});

const closingDetails = (): ExpandVisual => ({
  ...OPENED,
  detailsVisible: false,
  instant: false,
});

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
  const panelRef = useRef<HTMLDivElement>(null);
  const detailsInnerRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const openShift = useRef(0);

  if (shownKey !== resetKey) {
    setShownKey(resetKey);
    setExpand(openNow ? OPENED : IDLE_EXPAND);
  }

  const open = () => runSequence([
    {
      after: 'frame',
      run: () => {
        const details = detailsInnerRef.current;
        if (details) details.scrollTop = 0;
        const { detailsHeight } = measureExpand(panelRef.current, details, previewRef.current);
        openShift.current = 0;
        setDetailsMaxHeight(detailsHeight);
        setExpand(mounting());
      },
    },
    { after: LAYOUT_MS, run: () => setExpand(OPENED) },
  ]);

  const close = () => runSequence([
    ...(expand.detailsMounted
      ? [
          { after: 'frame' as const, run: () => setExpand(closingDetails()) },
          { after: LAYOUT_MS, run: () => setExpand(IDLE_EXPAND) },
        ]
      : [{ after: 'frame' as const, run: () => setExpand(IDLE_EXPAND) }]),
  ]);

  const animate = useEffectEvent((toOpen: boolean) => (toOpen ? open() : close()));

  useLayoutEffect(() => {
    if (!openNow) return;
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
  }, [openNow, resetKey]);

  useEffect(() => {
    if (openNow || leaving) return;
    return animate(expanded);
  }, [expanded, resetKey, openNow, leaving]);

  return { expand, detailsMaxHeight, panelRef, detailsInnerRef, previewRef };
};
