import { apiDelete, apiFetch } from './api';
import { Book, BookAPIRequest, BookLocation, BookUpdateRequest, RandomBook } from '../types';

export const getRandomBookByLocation = async (
  location: string,
  excludeId?: string,
): Promise<RandomBook> => {
  const params = new URLSearchParams(excludeId ? { location, exclude: excludeId } : { location });
  return apiFetch<RandomBook>(`/api/books/random?${params}`);
};

export const searchBooks = async (query: string): Promise<Book[]> => {
  return apiFetch<Book[]>(`/api/books?q=${query}`);
};

export const createBook = async (book: BookAPIRequest): Promise<Book> => {
  const formData = new FormData();
  formData.append('title', book.title);
  formData.append('author', book.author);
  formData.append('cover', book.cover);
  if (book.description) formData.append('description', book.description);
  return apiFetch<Book>('/api/books', { method: 'POST', body: formData });
};

export const updateBook = async (bookId: string, updates: BookUpdateRequest): Promise<Book> => {
  return apiFetch<Book>(`/api/books/${bookId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
};

export const updateBookDescription = async (bookId: string, description: string): Promise<Book> =>
  updateBook(bookId, { description });

export const deleteBook = async (bookId: string): Promise<void> => {
  await apiDelete(`/api/books/${bookId}`);
};

export const updateBookCover = async (bookId: string, cover: File): Promise<void> => {
  const formData = new FormData();
  formData.append('cover', cover);
  const res = await fetch(`/api/books/${bookId}/cover`, { method: 'PUT', body: formData });
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody?.message || 'API request failed');
  }
};

export const createBookLocation = async (bookLocation: BookLocation): Promise<BookLocation> => {
  const { bookId, locationId } = bookLocation;
  const formData = new FormData();
  formData.append('locationId', locationId);
  return apiFetch<BookLocation>(`/api/books/${bookId}/locations`, { method: 'POST', body: formData });
};

export const deleteBookLocation = async (bookId: string, locationId: string) => {
  await apiDelete(`/api/books/${bookId}/locations/${locationId}`);
};