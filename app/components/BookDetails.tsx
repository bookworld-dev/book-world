"use client";

import './book-panel/book-panel.css';
import BookPanelBody from './book-panel/BookPanelBody';
import { useBookPanel } from './book-panel/hooks/useBookPanel';
import { cx } from './book-panel/utils';

type Props = {
  locationCode: string;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
};

export default function BookDetails({ locationCode, expanded, onExpandedChange }: Props) {
  const {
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
  } = useBookPanel({ locationCode, expanded, onExpandedChange });

  return (
    <div
      className={cx(
        'book-panel',
        (expanded || expand.shift > 0 || expand.detailsMounted) && 'is-expanded',
        exiting && 'is-exiting',
        expand.instant && 'is-shift-instant',
      )}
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
