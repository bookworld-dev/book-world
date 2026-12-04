import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { IDLE_EXPAND, type ExpandVisual } from '../types';
import { measureExpand, runSequence } from '../utils';

const SHIFT_MS = 550;
const DESC_FADE_MS = 400;

const OPENED: ExpandVisual = {
  detailsMounted: true,
  detailsVisible: true,
  readMoreFaded: true,
  readMoreCollapsed: true,
  shift: 0,
  instant: false,
};
const MOUNTING: ExpandVisual = { ...OPENED, detailsVisible: false, instant: true };
const HIDING: ExpandVisual = { ...OPENED, detailsVisible: false };
const lifting = (shift: number): ExpandVisual => ({ ...IDLE_EXPAND, readMoreFaded: true, shift });
const lowering = (shift: number): ExpandVisual => ({ ...lifting(shift), instant: true });

export const useBookExpand = (expanded: boolean, resetKey: number) => {
  const [expand, setExpand] = useState(IDLE_EXPAND);
  const [shownKey, setShownKey] = useState(resetKey);
  const [detailsMaxHeight, setDetailsMaxHeight] = useState<number | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const detailsInnerRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const openShift = useRef(0);

  if (shownKey !== resetKey) {
    setShownKey(resetKey);
    setExpand(IDLE_EXPAND);
  }

  const open = () => runSequence([
    {
      after: 'frame',
      run: () => {
        const details = detailsInnerRef.current;
        if (details) details.scrollTop = 0;
        const { shift, detailsHeight } = measureExpand(panelRef.current, details, previewRef.current);
        openShift.current = shift;
        setDetailsMaxHeight(detailsHeight);
        setExpand(lifting(shift));
      },
    },
    { after: SHIFT_MS, run: () => setExpand(MOUNTING) },
    { after: 'frame', run: () => setExpand(OPENED) },
  ]);

  const close = () => runSequence(expand.detailsMounted
    ? [
        {
          after: 'frame',
          run: () => {
            detailsInnerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
            setExpand(HIDING);
          },
        },
        { after: DESC_FADE_MS, run: () => setExpand(lowering(openShift.current)) },
        { after: 'frame', run: () => setExpand(IDLE_EXPAND) },
      ]
    : [{ after: 'frame', run: () => setExpand(IDLE_EXPAND) }]);

  const animate = useEffectEvent((toOpen: boolean) => (toOpen ? open() : close()));

  useEffect(() => animate(expanded), [expanded, resetKey]);

  return { expand, detailsMaxHeight, panelRef, detailsInnerRef, previewRef };
};
