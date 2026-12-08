import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { isNarrowView } from '@/app/components/narrow';
import { IDLE_EXPAND } from '../expandVisuals';
import { runClose, runOpen, type ExpandSequenceOps } from '../expandSequences';
import type { ExpandVisual } from '../types';
import { fitExpandedDetails, measureExpand } from '../utils';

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

  const releasePanelHeight = () => {
    if (isNarrowView()) return;

    setLayoutInstant(true);
    setPanelLayoutHeight(null);
    requestAnimationFrame(() => setLayoutInstant(false));
  };

  const prepareOpenLayout = () => {
    const panel = panelRef.current;
    const details = detailsInnerRef.current;
    if (details) details.scrollTop = 0;
    const { shift, detailsHeight } = measureExpand(panel, details, previewRef.current);
    setDetailsMaxHeight(detailsHeight);
    return { panel, shift };
  };

  const sequenceOps: ExpandSequenceOps = {
    panelRef,
    collapsedPanelHeightRef,
    setExpand,
    setDetailsMaxHeight,
    setPanelLayoutHeight,
    prepareOpenLayout,
    finishCollapse: () => {
      setExpand(IDLE_EXPAND);
      requestAnimationFrame(() => releasePanelHeight());
    },
  };

  const animate = useEffectEvent((toOpen: boolean) =>
    toOpen ? runOpen(sequenceOps) : runClose(sequenceOps, expand.detailsMounted),
  );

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