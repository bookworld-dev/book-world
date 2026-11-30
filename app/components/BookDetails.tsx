"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Book, RandomBook } from '@/app/lib/types';
import { getRandomBookByLocation } from '@/app/lib/api/book.api';
import { generateCoverUrl } from '@/app/lib/utils/cover';

type Props = {
  locationCode: string;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
};

const EXIT_MS = 420;
const SHIFT_MS = 550;
const DESC_FADE_MS = 400;
const DETAILS_MARGIN = 14;

const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);

const RetryIcon = () => (
  <Icon>
    <path d="M21 12a9 9 0 1 1-2.6-6.3" />
    <path d="M21 3v6h-6" />
  </Icon>
);

const PlusIcon = () => (
  <Icon>
    <path d="M12 5v14" />
    <path d="M5 12h14" />
  </Icon>
);

type ExpandVisual = {
  detailsMounted: boolean;
  detailsVisible: boolean;
  readMoreFaded: boolean;
  readMoreCollapsed: boolean;
  shift: number;
  instant: boolean;
};

const IDLE_EXPAND: ExpandVisual = {
  detailsMounted: false,
  detailsVisible: false,
  readMoreFaded: false,
  readMoreCollapsed: false,
  shift: 0,
  instant: false,
};

type BookPanelBodyProps = {
  book: Book;
  canShuffle: boolean;
  exiting: boolean;
  expand: ExpandVisual;
  expanded: boolean;
  previewRef: RefObject<HTMLDivElement | null>;
  readMoreRef: RefObject<HTMLButtonElement | null>;
  detailsInnerRef: RefObject<HTMLDivElement | null>;
  onShuffle: () => void;
  onReadMore: () => void;
};

function BookPanelBody({
  book,
  canShuffle,
  exiting,
  expand,
  expanded,
  previewRef,
  readMoreRef,
  detailsInnerRef,
  onShuffle,
  onReadMore,
}: BookPanelBodyProps) {
  const [entering, setEntering] = useState(false);
  const [truncated, setTruncated] = useState(false);
  const previewTextRef = useRef<HTMLParagraphElement>(null);
  const expandBusy = exiting || expanded || expand.detailsMounted || expand.shift > 0;
  const hasDescription = Boolean(book.description);

  useEffect(() => {
    const id = requestAnimationFrame(() => setEntering(true));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    const el = previewTextRef.current;
    if (!el) {
      setTruncated(false);
      return;
    }
    const measure = () => setTruncated(el.scrollHeight > el.clientHeight + 1);
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [book.description, book.id]);

  return (
    <div className={`book-panel-body${entering ? ' is-entering' : ''}`}>
      <img
        className="book-panel-cover book-fade book-fade-cover"
        src={generateCoverUrl(book.id)}
        alt={book.title}
      />
      <div className="book-panel-meta book-fade book-fade-title">
        <div className="book-panel-meta-text">
          <p className="book-title">{book.title}</p>
          <p className="book-author">{book.author}</p>
        </div>
        {(truncated || canShuffle) && (
          <div className="book-panel-actions">
            {truncated && (
              <button
                type="button"
                className="book-panel-icon-btn"
                onClick={onReadMore}
                aria-label="Read more"
                disabled={expandBusy}
              >
                <PlusIcon />
              </button>
            )}
            {canShuffle && (
              <button
                type="button"
                className="book-panel-icon-btn"
                onClick={onShuffle}
                aria-label="Show another book"
                disabled={exiting}
              >
                <RetryIcon />
              </button>
            )}
          </div>
        )}
      </div>
      {hasDescription && (
        <>
          <div
            ref={previewRef}
            className={[
              'book-desc-preview',
              'book-fade',
              'book-fade-desc',
              expand.readMoreFaded ? 'is-faded' : '',
              expand.readMoreCollapsed ? 'is-collapsed' : '',
            ].filter(Boolean).join(' ')}
            aria-hidden={expand.readMoreFaded}
          >
            <p ref={previewTextRef} className="book-description is-preview">
              {book.description}
            </p>
            {truncated && (
              <button
                ref={readMoreRef}
                type="button"
                className="book-read-more"
                onClick={onReadMore}
                disabled={expandBusy}
                tabIndex={expand.readMoreFaded ? -1 : 0}
              >
                Read more
              </button>
            )}
          </div>
          <div
            className={[
              'book-panel-details',
              expand.detailsMounted ? 'is-open' : '',
              expand.detailsVisible ? 'is-visible' : '',
            ].filter(Boolean).join(' ')}
            aria-hidden={!expand.detailsVisible}
          >
            <div ref={detailsInnerRef} className="book-panel-details-inner">
              <p className="book-description">{book.description}</p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

const wait = (ms: number) => new Promise<void>((resolve) => {
  window.setTimeout(resolve, ms);
});

const preloadCover = async (bookId: string) => {
  try {
    const img = new Image();
    img.src = generateCoverUrl(bookId);
    if (typeof img.decode === 'function') await img.decode();
    else await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject();
    });
  } catch {
    // Cover may 404 locally; enter animation still proceeds.
  }
};

export default function BookDetails({ locationCode, expanded, onExpandedChange }: Props) {
  const [book, setBook] = useState<Book | null>(null);
  const [canShuffle, setCanShuffle] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [expand, setExpand] = useState<ExpandVisual>(IDLE_EXPAND);
  const [exiting, setExiting] = useState(false);
  const [animKey, setAnimKey] = useState(0);
  const bookRef = useRef<Book | null>(null);
  const detailsInnerRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const readMoreRef = useRef<HTMLButtonElement>(null);
  const lastShiftRef = useRef(0);
  const transitionId = useRef(0);
  const expandVisualRef = useRef(expand);

  bookRef.current = book;
  expandVisualRef.current = expand;

  const measureShift = useCallback(() => {
    const fullHeight = detailsInnerRef.current?.scrollHeight ?? 120;
    const preview = previewRef.current;
    const previewHeight = preview?.offsetHeight || 72;
    const previewMargin = preview ? parseFloat(getComputedStyle(preview).marginTop) || 0 : 12;
    return Math.max(0, fullHeight + DETAILS_MARGIN - previewHeight - previewMargin);
  }, []);

  const presentBook = useCallback((next: RandomBook) => {
    const { canShuffle: nextCanShuffle, ...bookOnly } = next;
    onExpandedChange(false);
    setExpand(IDLE_EXPAND);
    lastShiftRef.current = 0;
    setExiting(false);
    setError(false);
    setCanShuffle(nextCanShuffle);
    setBook(bookOnly);
    setAnimKey((key) => key + 1);
    setLoading(false);
  }, [onExpandedChange]);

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
    setExpand(IDLE_EXPAND);
    lastShiftRef.current = 0;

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
  }, [failPresent, onExpandedChange, presentBook]);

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
    void transitionToBook(
      () => getRandomBookByLocation(locationCode),
      { exitFirst: !!bookRef.current },
    );
  }, [locationCode]); // eslint-disable-line react-hooks/exhaustive-deps -- only re-run on location change

  useEffect(() => {
    let cancelled = false;
    const timers: number[] = [];
    let raf = 0;

    if (expanded) {
      setExpand({
        ...IDLE_EXPAND,
        readMoreFaded: true,
      });

      raf = window.requestAnimationFrame(() => {
        if (cancelled) return;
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
        setExpand((prev) => ({ ...prev, detailsVisible: false }));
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
        setExpand((prev) => ({
          ...prev,
          shift: 0,
          readMoreFaded: false,
          readMoreCollapsed: false,
        }));
      }
    }

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf);
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [expanded, book?.id, book?.description, measureShift]);

  return (
    <div
      className={[
        'book-panel',
        expanded || expand.shift > 0 || expand.detailsMounted ? 'is-expanded' : '',
        exiting ? 'is-exiting' : '',
        expand.instant ? 'is-shift-instant' : '',
      ].filter(Boolean).join(' ')}
      style={{ ['--book-expand-shift' as string]: `${expand.shift}px` }}
    >
      {loading && !book && <p className="book-fade book-fade-cover">Loading...</p>}
      {error && !book && <p className="book-fade book-fade-cover">No books found here.</p>}
      {book && (
        <BookPanelBody
          key={animKey}
          book={book}
          canShuffle={canShuffle}
          exiting={exiting}
          expand={expand}
          expanded={expanded}
          previewRef={previewRef}
          readMoreRef={readMoreRef}
          detailsInnerRef={detailsInnerRef}
          onShuffle={() => void shuffleBook()}
          onReadMore={() => onExpandedChange(true)}
        />
      )}
    </div>
  );
}
