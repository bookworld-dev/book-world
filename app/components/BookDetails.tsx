"use client";

import './book-panel/book-panel.css';
import BookPanelBody from './book-panel/BookPanelBody';
import { useBookExpand } from './book-panel/hooks/useBookExpand';
import { useBookTransition } from './book-panel/hooks/useBookTransition';
import { cx } from '@/app/lib/utils/cx';

type Props = {
  locationCode: string;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
};

const BookDetails = ({ locationCode, expanded, onExpandedChange }: Props) => {
  const { book, status, bookKey, canShuffle, shuffle } = useBookTransition(locationCode, () => onExpandedChange(false));
  const { expand, detailsMaxHeight, panelRef, detailsInnerRef, previewRef } = useBookExpand(expanded, bookKey);
  const exiting = status === 'exiting';
  const isExpanded = expanded || expand.shift > 0 || expand.detailsMounted;

  return (
    <div
      ref={panelRef}
      className={cx(
        'book-panel',
        isExpanded && 'is-expanded',
        exiting && 'is-exiting',
        expand.instant && 'is-shift-instant',
      )}
      style={{
        ['--book-expand-shift' as string]: `${expand.shift}px`,
        ['--book-details-max-height' as string]: detailsMaxHeight === null ? 'none' : `${detailsMaxHeight}px`,
      }}
    >
      {status === 'loading' && !book && <p className="book-fade book-fade-cover">Loading...</p>}
      {status === 'error' && <p className="book-fade book-fade-cover">No books found here.</p>}
      {book && (
        <BookPanelBody
          key={bookKey}
          book={book}
          canShuffle={canShuffle}
          exiting={exiting}
          expand={expand}
          expanded={expanded}
          previewRef={previewRef}
          detailsInnerRef={detailsInnerRef}
          onShuffle={shuffle}
          onReadMore={() => onExpandedChange(true)}
        />
      )}
    </div>
  );
};

export default BookDetails;
