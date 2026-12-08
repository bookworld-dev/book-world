import './book-panel.css';
import BookPanelBody from './BookPanelBody';
import BookPanelFooter from './BookPanelFooter';
import { useBookExpand } from './hooks/useBookExpand';
import { useBookTransition } from './hooks/useBookTransition';
import { isNarrowView, useNarrowView } from '@/app/components/narrow';
import { cx } from '@/app/lib/utils/cx';

type Props = {
  locationCode: string;
  locationNames: Record<string, string>;
  leaving: boolean;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  onClose: () => void;
};

const BookPanel = ({ locationCode, locationNames, leaving, expanded, onExpandedChange, onClose }: Props) => {
  const narrow = useNarrowView();
  const { book, status, bookKey, canShuffle, shuffle } = useBookTransition(locationCode, () => {
    if (!isNarrowView()) onExpandedChange(false);
  });
  const { expand, detailsMaxHeight, panelRef, detailsInnerRef, previewRef } = useBookExpand(expanded, bookKey, {
    startExpanded: narrow,
  });
  const exiting = status === 'exiting';
  const isExpanded = expanded || expand.shift > 0 || expand.detailsMounted;

  return (
    <div
      ref={panelRef}
      className={cx(
        'book-panel',
        isExpanded && 'is-expanded',
        exiting && 'is-exiting',
        leaving && 'is-leaving',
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
          locationCode={locationCode}
          locationNames={locationNames}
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
      <BookPanelFooter onClose={onClose} />
    </div>
  );
};

export default BookPanel;
