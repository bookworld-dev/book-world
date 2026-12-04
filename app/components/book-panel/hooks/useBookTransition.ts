import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { getRandomBookByLocation } from '@/app/lib/api/book.api';
import type { RandomBook } from '@/app/lib/types';
import { EXIT_MS } from '../constants';
import { fetchWithCover, wait } from '../utils';

type Status = 'loading' | 'ready' | 'exiting' | 'error';

const fetchAnotherBook = (locationCode: string, currentId: string) =>
  getRandomBookByLocation(locationCode, currentId).catch(() => getRandomBookByLocation(locationCode));

export const useBookTransition = (locationCode: string, onTransitionStart: () => void) => {
  const [book, setBook] = useState<RandomBook | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [bookKey, setBookKey] = useState(0);
  const latestRequest = useRef(0);

  const present = (next: RandomBook | null) => {
    setBook(next);
    setStatus(next ? 'ready' : 'error');
    if (next) setBookKey((key) => key + 1);
  };

  const transition = async (fetchBook: () => Promise<RandomBook>) => {
    const request = ++latestRequest.current;
    const exitFirst = book !== null;
    onTransitionStart();
    setStatus(exitFirst ? 'exiting' : 'loading');

    const [result] = await Promise.allSettled([
      fetchWithCover(fetchBook),
      exitFirst ? wait(EXIT_MS) : undefined,
    ]);
    if (request !== latestRequest.current) return;
    present(result.status === 'fulfilled' ? result.value : null);
  };

  const loadForLocation = useEffectEvent(() => transition(() => getRandomBookByLocation(locationCode)));

  useEffect(() => {
    const id = window.setTimeout(loadForLocation, 0);
    return () => window.clearTimeout(id);
  }, [locationCode]);

  const shuffle = () => {
    if (book && status !== 'exiting') void transition(() => fetchAnotherBook(locationCode, book.id));
  };

  return { book, status, bookKey, canShuffle: book?.canShuffle ?? false, shuffle };
};
