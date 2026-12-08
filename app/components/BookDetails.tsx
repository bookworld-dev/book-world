"use client";

import BookPanel from './book-panel/BookPanel';
import { EXIT_MS } from './book-panel/constants';
import { useExitPresence } from './book-panel/hooks/useExitPresence';

type Props = {
  locationCode: string | null;
  locationNames: Record<string, string>;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
};

const BookDetails = ({ locationCode, locationNames, expanded, onExpandedChange }: Props) => {
  const { shown, leaving } = useExitPresence(locationCode, EXIT_MS);

  return shown && (
    <BookPanel
      locationCode={shown}
      locationNames={locationNames}
      leaving={leaving}
      expanded={expanded}
      onExpandedChange={onExpandedChange}
    />
  );
};

export default BookDetails;
