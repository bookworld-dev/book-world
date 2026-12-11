"use client";

import { deleteBook, updateBook } from "@/app/lib/api/book.api";
import { Book } from "@/app/lib/types";
import { generateCoverUrl } from "@/app/lib/utils/cover";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  book: Book;
};

const EditBook = ({ book }: Props) => {
  const router = useRouter();
  const [title, setTitle] = useState(book.title);
  const [author, setAuthor] = useState(book.author);
  const [description, setDescription] = useState(book.description ?? '');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateBook(book.id, { title, author, description });
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    const confirmed = window.confirm(
      `Delete “${title}” by ${author}? This cannot be undone.`,
    );
    if (!confirmed) return;

    setDeleting(true);
    try {
      await deleteBook(book.id);
      router.push('/admin');
      router.refresh();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="admin-section">
      <div className="admin-book-header">
        <img className="admin-cover" src={generateCoverUrl(book.id)} alt={title} />
      </div>
      <form className="admin-form" onSubmit={handleSave}>
        <div className="admin-field">
          <label htmlFor="edit-book-title">Title</label>
          <input
            id="edit-book-title"
            className="admin-input"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>
        <div className="admin-field">
          <label htmlFor="edit-book-author">Author</label>
          <input
            id="edit-book-author"
            className="admin-input"
            type="text"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            required
          />
        </div>
        <div className="admin-field">
          <label htmlFor="edit-book-description">Description</label>
          <textarea
            id="edit-book-description"
            className="admin-input"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={6}
          />
        </div>
        <div className="admin-actions" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button className="admin-btn admin-btn-primary" type="submit" disabled={saving || deleting}>
            Save changes
          </button>
          <button
            className="admin-btn-danger"
            type="button"
            onClick={handleDelete}
            disabled={saving || deleting}
          >
            Delete book
          </button>
        </div>
      </form>
    </div>
  );
};

export default EditBook;