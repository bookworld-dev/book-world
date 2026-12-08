import type { MutableRefObject, RefObject } from 'react';
import { isNarrowView } from '@/app/components/narrow';
import {
  COLLAPSE_DETAILS_EXIT_MS,
  DESKTOP_EXPAND_DETAILS_DELAY_MS,
  DESKTOP_EXPAND_DURATION_MS,
} from './constants';
import { COLLAPSING, COLLAPSING_PREVIEW, EXPANDING_LAYOUT, IDLE_EXPAND, OPENED, mounting } from './expandVisuals';
import type { ExpandVisual } from './types';
import { desktopExpandedPanelHeight, runSequence } from './utils';

type Step = { after: number | 'frame'; run: () => void };

export type ExpandSequenceOps = {
  panelRef: RefObject<HTMLDivElement | null>;
  collapsedPanelHeightRef: MutableRefObject<number | null>;
  setExpand: (next: ExpandVisual) => void;
  setDetailsMaxHeight: (next: number | null) => void;
  setPanelLayoutHeight: (next: number | null) => void;
  prepareOpenLayout: () => { panel: HTMLDivElement | null; shift: number };
  finishCollapse: () => void;
};

const collapseTailMs = DESKTOP_EXPAND_DURATION_MS - COLLAPSE_DETAILS_EXIT_MS;

const collapseTailSteps = (setExpand: ExpandSequenceOps['setExpand'], onIdle: () => void): Step[] => [
  { after: COLLAPSE_DETAILS_EXIT_MS, run: () => setExpand(COLLAPSING_PREVIEW) },
  { after: collapseTailMs, run: onIdle },
];

export const runDesktopOpen = (ops: ExpandSequenceOps) =>
  runSequence([
    {
      after: 'frame',
      run: () => {
        const { panel } = ops.prepareOpenLayout();
        if (panel) {
          ops.collapsedPanelHeightRef.current = panel.offsetHeight;
          ops.setPanelLayoutHeight(panel.offsetHeight);
        }
        ops.setExpand(EXPANDING_LAYOUT);
      },
    },
    {
      after: 'frame',
      run: () => {
        if (ops.panelRef.current) {
          ops.setPanelLayoutHeight(desktopExpandedPanelHeight(ops.panelRef.current));
        }
      },
    },
    { after: DESKTOP_EXPAND_DETAILS_DELAY_MS, run: () => ops.setExpand(OPENED) },
  ]);

export const runMobileOpen = (ops: Pick<ExpandSequenceOps, 'setExpand' | 'prepareOpenLayout'>) =>
  runSequence([
    {
      after: 'frame',
      run: () => {
        const { shift } = ops.prepareOpenLayout();
        ops.setExpand(mounting(shift));
      },
    },
    { after: 'frame', run: () => ops.setExpand(OPENED) },
  ]);

export const runDesktopClose = (ops: ExpandSequenceOps) => {
  const startClose = () => {
    ops.setDetailsMaxHeight(null);
    ops.setExpand(COLLAPSING);
  };

  return runSequence([
    {
      after: 'frame',
      run: () => {
        const panel = ops.panelRef.current;
        const target = ops.collapsedPanelHeightRef.current;
        if (panel) ops.setPanelLayoutHeight(panel.offsetHeight);
        startClose();
        if (target !== null) {
          requestAnimationFrame(() => ops.setPanelLayoutHeight(target));
        }
      },
    },
    ...collapseTailSteps(ops.setExpand, ops.finishCollapse),
  ]);
};

export const runMobileClose = (ops: Pick<ExpandSequenceOps, 'setExpand' | 'setDetailsMaxHeight'>) =>
  runSequence([
    {
      after: 'frame',
      run: () => {
        ops.setDetailsMaxHeight(null);
        ops.setExpand(COLLAPSING);
      },
    },
    ...collapseTailSteps(ops.setExpand, () => ops.setExpand(IDLE_EXPAND)),
  ]);

export const runOpen = (ops: ExpandSequenceOps) =>
  isNarrowView() ? runMobileOpen(ops) : runDesktopOpen(ops);

export const runClose = (ops: ExpandSequenceOps, detailsMounted: boolean) => {
  if (!detailsMounted) {
    ops.setPanelLayoutHeight(null);
    ops.setExpand(IDLE_EXPAND);
    return () => {};
  }
  return isNarrowView() ? runMobileClose(ops) : runDesktopClose(ops);
};