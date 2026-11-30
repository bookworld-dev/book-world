import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getRandomBookByLocation } from '@/app/lib/api/book.api';
import type { Book, RandomBook } from '@/app/lib/types';
import { EXIT_MS } from '../constants';
import { preloadCover, wait } from '../utils';

type Options = {
  locationCode: string;
  onExpandedChange: (expanded: boolean) => void;
  resetExpand: () => void;
};

export function useBookTransition({ locationCode, onExpandedChange, resetExpand }: Options) {
  const [book, setBook] = useState<Book | null>(null);
  const [canShuffle, setCanShuffle] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [animKey, setAnimKey] = useState(0);
  const bookRef = useRef<Book | null>(null);
  const transitionId = useRef(0);

  useLayoutEffect(() => {
    bookRef.current = book;
  }, [book]);

  const presentBook = useCallback((next: RandomBook) => {
    const { canShuffle: nextCanShuffle, ...bookOnly } = next;
    onExpandedChange(false);
    resetExpand();
    setExiting(false);
    setError(false);
    setCanShuffle(nextCanShuffle);
    setBook(bookOnly);
    setAnimKey((key) => key + 1);
    setLoading(false);
  }, [onExpandedChange, resetExpand]);

  const failPresent = useCallback(() => {
    setBook(null);
    setCanShuffle(false);
    setError(true);
    setExiting(false);
    setLoading(false);
  }, []);

  const transitionToBook = useCallback(async (
    fetchNext: () => Promise<RandomBook>,
    { exitFirst }: { exitFirst: boolean },
  ) => {
    const id = ++transitionId.current;
    setError(false);
    onExpandedChange(false);
    resetExpand();

    const shouldExit = exitFirst && !!bookRef.current;
    if (shouldExit) setExiting(true);
    else {
      setLoading(true);
      setExiting(false);
    }

    let next: RandomBook | null = null;
    let failed = false;
    try {
      const [fetched] = await Promise.all([
        fetchNext(),
        shouldExit ? wait(EXIT_MS) : Promise.resolve(),
      ]);
      next = fetched;
      await preloadCover(fetched.id);
    } catch {
      failed = true;
      if (shouldExit) await wait(EXIT_MS);
    }

    if (id !== transitionId.current) return;
    if (failed || !next) {
      failPresent();
      return;
    }
    presentBook(next);
  }, [failPresent, onExpandedChange, presentBook, resetExpand]);

  const shuffleBook = useCallback(async () => {
    const current = bookRef.current;
    if (!current || exiting) return;
    await transitionToBook(
      async () => {
        try {
          return await getRandomBookByLocation(locationCode, current.id);
        } catch {
          return getRandomBookByLocation(locationCode);
        }
      },
      { exitFirst: true },
    );
  }, [exiting, locationCode, transitionToBook]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void transitionToBook(
        () => getRandomBookByLocation(locationCode),
        { exitFirst: !!bookRef.current },
      );
    }, 0);
    return () => window.clearTimeout(id);
  }, [locationCode]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    book,
    canShuffle,
    loading,
    error,
    exiting,
    animKey,
    shuffleBook,
  };
}
