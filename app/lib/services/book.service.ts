import { Book, BookAPIRequest, BookLocation, BookUpdateRequest, RandomBook } from "@/app/lib/types";
import * as bookRepo from '../repos/book.repo';
import * as locationService from './location.service';
import { uploadCover, deleteCover } from '../storage/cover';

export const getRandomBookByLocationCode = async (
  locationCode: string,
  excludeId?: string,
): Promise<RandomBook> => {
  const location = await locationService.getLocationByCode(locationCode);
  const book = await bookRepo.getRandomBookByLocation(location, excludeId);
  const [total, bookLocations] = await Promise.all([
    bookRepo.countBooksByLocationId(location.id),
    locationService.getLocationsByBookId(book.id),
  ]);
  const locationCodes = bookLocations.map((entry) => entry.code).sort((a, b) => a.localeCompare(b));
  return { ...book, canShuffle: total > 1, locationCodes };
}

export const getBooksByLocationId = async (locationId: string): Promise<Book[]> => {
  return bookRepo.getBooksByLocationId(locationId);
}

export const createBook = async ({ title, author, description, cover }: BookAPIRequest): Promise<Book> => {
  const id = crypto.randomUUID();
  await uploadCover(cover, id);
  return bookRepo.createBook(id, { title, author, description });
}

export const updateBook = async (id: string, fields: BookUpdateRequest): Promise<Book> =>
  bookRepo.updateBook(id, fields);

export const replaceBookCover = async (id: string, cover: File): Promise<void> => {
  await getBookById(id);
  await uploadCover(cover, id);
};

export const updateBookDescription = async (id: string, description: string): Promise<Book> =>
  bookRepo.updateBookDescription(id, description);

export const getBookById = async (id: string): Promise<Book> => {
  return await bookRepo.getBookById(id);
}

export const deleteBookById = async (id: string) => {
  await deleteCover(id);
  return await bookRepo.deleteBookById(id);
}

export const createBookLocation = async (bookLocation: BookLocation) => {
  await bookRepo.createBookLocation(bookLocation);
}

export const deleteBookLocation = async (bookLocation: BookLocation) => {
  await bookRepo.deleteBookLocation(bookLocation);
}

export const getBooksWithoutDescription = async (): Promise<Book[]> => {
  return bookRepo.getBooksWithoutDescription();
}

export const getBooksByTagId = async (tagId: string): Promise<Book[]> => {
  return bookRepo.getBooksByTagId(tagId);
}

export const getBooksWithoutTags = async (): Promise<Book[]> => {
  return bookRepo.getBooksWithoutTags();
}

export const queryBooks = async (query: string): Promise<Book[]> => {
  return bookRepo.queryBooks(query);
}
