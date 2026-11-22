export const generateCoverUrl = (bookId: string): string => {
  if (process.env.NEXT_PUBLIC_LOCAL_COVER_URL) {
    return process.env.NEXT_PUBLIC_LOCAL_COVER_URL;
  }

  return `${process.env.NEXT_PUBLIC_COVER_STORAGE_URL}/${bookId}`;
};
