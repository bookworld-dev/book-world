import { describe, expect, it, MockedFunction, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { exampleBook } from '@/app/__tests__/fixtures';

vi.mock('../../book.controller', () => ({
  replaceBookCover: vi.fn(),
}));

import { replaceBookCover } from '../../book.controller';
import { PUT } from './route';

const mockedReplaceBookCover = replaceBookCover as MockedFunction<typeof replaceBookCover>;

describe('PUT /api/books/:bookId/cover', () => {
  it('replaces the cover via the controller', async () => {
    const cover = new File(['bytes'], 'cover.jpg', { type: 'image/jpeg' });
    const formData = new FormData();
    formData.append('cover', cover);
    const reqParams = { params: Promise.resolve({ bookId: exampleBook.id }) };
    const req = new NextRequest(`http://localhost/api/books/${exampleBook.id}/cover`, {
      method: 'PUT',
      body: formData,
    });

    const res = await PUT(req, reqParams);

    expect(res.status).toEqual(204);
    expect(mockedReplaceBookCover).toHaveBeenCalledWith(exampleBook.id, cover);
  });

  it('returns 400 when cover is missing', async () => {
    const reqParams = { params: Promise.resolve({ bookId: exampleBook.id }) };
    const req = new NextRequest(`http://localhost/api/books/${exampleBook.id}/cover`, {
      method: 'PUT',
      body: new FormData(),
    });

    const res = await PUT(req, reqParams);
    expect(res.status).toEqual(400);
  });
});