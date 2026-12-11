import { getDb } from '@/app/lib/db';
import { Book, BookLocation, BookRequest, BookUpdateRequest, Location } from '@/app/lib/types';
import { BookNotFoundError } from '../errors/book.errors';

type BookDBRow = {
  id: string;
  title: string;
  author: string;
  description: string | null;
};

const toBook = (row: BookDBRow): Book => ({
  id: row.id,
  title: row.title,
  author: row.author,
  description: row.description ?? undefined,
});

export const getRandomBookByLocation = async (
  location: Location,
  excludeId?: string,
): Promise<Book> => {
  const result = await getDb().query(
    `
    SELECT b.id, b.title, b.author, b.description
    FROM books b
    JOIN book_locations bl ON bl.book_id = b.id
    WHERE bl.location_id = $1
      AND ($2::uuid IS NULL OR b.id <> $2)
    ORDER BY RANDOM()
    LIMIT 1;
    `, [location.id, excludeId ?? null]
  );

  if (result.rows.length <= 0) throw new BookNotFoundError();
  return toBook(result.rows[0]);
};

export const getBooksByLocationId = async (locationId: string): Promise<Book[]> => {
  const result = await getDb().query(
    `
    SELECT b.id, b.title, b.author, b.description
    FROM books b
    JOIN book_locations bl ON bl.book_id = b.id
    WHERE bl.location_id = $1;
    `, [locationId]
  );

  return result.rows.map(toBook);
};

export const countBooksByLocationId = async (locationId: string): Promise<number> => {
  const result = await getDb().query(
    `
    SELECT COUNT(*)::int AS count
    FROM book_locations
    WHERE location_id = $1;
    `,
    [locationId],
  );
  return result.rows[0]?.count ?? 0;
};

export const createBook = async (id: string, bookReq: BookRequest): Promise<Book> => {
  const result = await getDb().query(
    `
    INSERT INTO books (id, title, author, description)
    VALUES ($1, $2, $3, $4)
    RETURNING *
    `, [id, bookReq.title, bookReq.author, bookReq.description ?? null]
  );

  return toBook(result.rows[0]);
}

export const updateBook = async (id: string, fields: BookUpdateRequest): Promise<Book> => {
  const assignments: string[] = [];
  const values: (string | null)[] = [id];

  if (fields.title !== undefined) {
    values.push(fields.title);
    assignments.push(`title = $${values.length}`);
  }
  if (fields.author !== undefined) {
    values.push(fields.author);
    assignments.push(`author = $${values.length}`);
  }
  if (fields.description !== undefined) {
    values.push(fields.description);
    assignments.push(`description = $${values.length}`);
  }

  if (assignments.length === 0) throw new BookNotFoundError();

  const result = await getDb().query(
    `
    UPDATE books
    SET ${assignments.join(', ')}
    WHERE id = $1
    RETURNING id, title, author, description
    `,
    values,
  );

  if (result.rows.length === 0) throw new BookNotFoundError();
  return toBook(result.rows[0]);
};

export const updateBookDescription = async (id: string, description: string): Promise<Book> =>
  updateBook(id, { description });

export const getBookById = async (id: string): Promise<Book> => {
  try {
    const result = await getDb().query(
      `
        SELECT id, title, author, description
        FROM books
        WHERE id = $1
        LIMIT 1;
      `, [id]
    );
    return toBook(result.rows[0]);
  } catch (e) {
    throw new BookNotFoundError();
  }
}

export const deleteBookById = async (id: string) => {
  await getDb().query(
    `
    DELETE FROM books WHERE id = $1;
    `, [id]
  )
}

export const createBookLocation = async (bookLocation: BookLocation) => {
  await getDb().query(
    `
    INSERT INTO book_locations (book_id, location_id)
    VALUES ($1,$2);
    `, [ bookLocation.bookId, bookLocation.locationId ]
  );
}

export const deleteBookLocation = async (bookLocation: BookLocation) => {
  await getDb().query(
    `
    DELETE FROM book_locations
    WHERE book_id = $1 AND location_id = $2;
    `, [ bookLocation.bookId, bookLocation.locationId ]
  );
}

export const getBooksWithoutDescription = async (): Promise<Book[]> => {
  const result = await getDb().query(
    `
    SELECT id, title, author, description
    FROM books
    WHERE description IS NULL OR TRIM(description) = ''
    ORDER BY title;
    `
  );
  return result.rows.map(toBook);
}

export const getBooksByTagId = async (tagId: string): Promise<Book[]> => {
  const result = await getDb().query(
    `
    SELECT b.id, b.title, b.author, b.description
    FROM books b
    JOIN book_tags bt ON bt.book_id = b.id
    WHERE bt.tag_id = $1
    ORDER BY b.title;
    `, [tagId]
  );
  return result.rows.map(toBook);
};

export const getBooksWithoutTags = async (): Promise<Book[]> => {
  const result = await getDb().query(
    `
    SELECT id, title, author, description
    FROM books
    WHERE id NOT IN (SELECT DISTINCT book_id FROM book_tags)
    ORDER BY title;
    `
  );
  return result.rows.map(toBook);
}

export const queryBooks = async (query: string): Promise<Book[]> => {
  const result = await getDb().query(
    `
    SELECT id, title, author, description
    FROM books
    WHERE title ILIKE $1 OR author ILIKE $1
    ORDER BY title
    LIMIT 50;
    `, [`%${query}%`]
  );

  return result.rows.map(toBook);
}
