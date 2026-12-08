import './book-panel.css';
import BookPanelBody from './BookPanelBody';
import { useBookExpand } from './hooks/useBookExpand';
import { useBookTransition } from './hooks/useBookTransition';
import { isNarrowView } from '@/app/components/narrow';
import { cx } from '@/app/lib/utils/cx';

type Props = {
  locationCode: string;
  locationNames: Record<string, string>;
  leaving: boolean;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
};

<<<<<<< HEAD
const BookPanel = ({ locationCode, locationNames, leaving, expanded, onExpandedChange }: Props) => {
  const narrow = useNarrowView();
=======
const BookPanel = ({ locationCode, locationNames, leaving, expanded, onExpandedChange, onClose }: Props) => {
>>>>>>> bd552e2 (Desktop read-more expand/collapse and map hover labels.)
  const { book, status, bookKey, canShuffle, shuffle } = useBookTransition(locationCode, () => {
    if (!isNarrowView()) onExpandedChange(false);
  });
  const { expand, detailsMaxHeight, panelLayoutHeight, layoutInstant, panelRef, detailsInnerRef, previewRef } =
    useBookExpand(expanded, bookKey, { leaving });
  const exiting = status === 'exiting';
  const isExpanded = !expand.collapsing && (expand.shift > 0 || expand.detailsMounted);

  return (
    <div
      ref={panelRef}
      className={cx(
        'book-panel',
        isExpanded && 'is-expanded',
        expand.detailsVisible && 'is-expand-details-visible',
        expand.collapsing && 'is-collapsing',
        exiting && 'is-exiting',
        leaving && 'is-leaving',
        (expand.instant || layoutInstant) && 'is-shift-instant',
      )}
      style={{
        ['--book-expand-shift' as string]: `${expand.shift}px`,
        ['--book-details-max-height' as string]: detailsMaxHeight === null ? 'none' : `${detailsMaxHeight}px`,
        ...(panelLayoutHeight === null
          ? {}
          : { ['--book-panel-layout-height' as string]: `${panelLayoutHeight}px` }),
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
    </div>
  );
};

export default BookPanel;
