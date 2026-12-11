import { NextRequest, NextResponse } from 'next/server';
import { PromisedBookParams } from '@/app/lib/types';
import * as bookController from '../../book.controller';
import { BookNotFoundError } from '@/app/lib/errors/book.errors';

const readCoverFile = (formData: FormData): File | null => {
  const cover = formData.get('cover');
  if (!(cover instanceof File) || !cover.type.startsWith('image/')) return null;
  return cover;
};

export const PUT = async (req: NextRequest, { params }: PromisedBookParams) => {
  const { bookId } = await params;
  const cover = readCoverFile(await req.formData());
  if (!cover) {
    return NextResponse.json({ message: 'Invalid cover' }, { status: 400 });
  }

  try {
    await bookController.replaceBookCover(bookId, cover);
    return new Response(null, { status: 204 });
  } catch (e) {
    if (e instanceof BookNotFoundError) {
      return NextResponse.json({ error: e.message }, { status: 404 });
    }
    throw e;
  }
};