"use client";

import BookPanel from './book-panel/BookPanel';
import { EXIT_MS } from './book-panel/constants';
import { useExitPresence } from './book-panel/hooks/useExitPresence';

type Props = {
  locationCode: string | null;
  locationName: string | null;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
};

const BookDetails = ({ locationCode, locationName, expanded, onExpandedChange }: Props) => {
  const { shown, leaving } = useExitPresence(locationCode, EXIT_MS);
  const { shown: shownName } = useExitPresence(locationName, EXIT_MS);

  return shown && (
    <BookPanel
      locationCode={shown}
      locationName={shownName}
      leaving={leaving}
      expanded={expanded}
      onExpandedChange={onExpandedChange}
    />
  );
};

export default BookDetails;
