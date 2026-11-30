import { useCallback, useLayoutEffect, useRef } from 'react';
import { useBookExpand } from './useBookExpand';
import { useBookTransition } from './useBookTransition';

type Options = {
  locationCode: string;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
};

export function useBookPanel({ locationCode, expanded, onExpandedChange }: Options) {
  const resetExpandRef = useRef(() => {});
  const resetExpand = useCallback(() => {
    resetExpandRef.current();
  }, []);

  const {
    book,
    canShuffle,
    loading,
    error,
    exiting,
    animKey,
    shuffleBook,
  } = useBookTransition({ locationCode, onExpandedChange, resetExpand });

  const {
    expand,
    resetExpand: resetExpandState,
    detailsInnerRef,
    previewRef,
    readMoreRef,
  } = useBookExpand(expanded, book?.id, book?.description);

  useLayoutEffect(() => {
    resetExpandRef.current = resetExpandState;
  }, [resetExpandState]);

  return {
    book,
    canShuffle,
    loading,
    error,
    exiting,
    animKey,
    shuffleBook,
    expand,
    detailsInnerRef,
    previewRef,
    readMoreRef,
  };
}
