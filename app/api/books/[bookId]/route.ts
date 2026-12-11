import { NextRequest, NextResponse } from "next/server";
import * as bookController from '../book.controller';
import { BookNotFoundError } from "../../../lib/errors/book.errors";
import { PromisedBookParams } from "@/app/lib/types";
import type { BookUpdateRequest } from "@/app/lib/types";

const parseBookUpdate = (body: unknown): BookUpdateRequest | null => {
  if (!body || typeof body !== 'object') return null;
  const record = body as Record<string, unknown>;
  const updates: BookUpdateRequest = {};

  if (record.title !== undefined) {
    if (typeof record.title !== 'string' || !record.title.trim()) return null;
    updates.title = record.title.trim();
  }
  if (record.author !== undefined) {
    if (typeof record.author !== 'string' || !record.author.trim()) return null;
    updates.author = record.author.trim();
  }
  if (record.description !== undefined) {
    if (typeof record.description !== 'string') return null;
    updates.description = record.description;
  }

  return Object.keys(updates).length > 0 ? updates : null;
};

export const GET = async (_req: NextRequest, { params }: PromisedBookParams) => {
  try {
    const { bookId } = await params;
    const book = await bookController.getBookById(bookId);
    return NextResponse.json(book);
  } catch (e) {
    if (e instanceof BookNotFoundError) {
      return NextResponse.json(
        { error: e.message },
        { status: 404 }
      );
    }
    throw e;
  }
};

export const PATCH = async (req: NextRequest, { params }: PromisedBookParams) => {
  const { bookId } = await params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: 'Invalid JSON' }, { status: 400 });
  }
  const updates = parseBookUpdate(body);
  if (!updates) {
    return NextResponse.json({ message: 'Invalid book update' }, { status: 400 });
  }
  try {
    const book = await bookController.updateBook(bookId, updates);
    return NextResponse.json(book);
  } catch (e) {
    if (e instanceof BookNotFoundError) {
      return NextResponse.json({ error: e.message }, { status: 404 });
    }
    throw e;
  }
};

export const DELETE = async (_req: NextRequest, { params }: PromisedBookParams) => {
  const { bookId } = await params;
  await bookController.deleteBookById(bookId);
  return new Response(null, { status: 204 });
};