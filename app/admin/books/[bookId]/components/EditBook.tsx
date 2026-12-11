"use client";

import BookDescriptionEditor from "@/app/admin/components/BookDescriptionEditor";
import { useAdminToast } from "@/app/admin/components/AdminToastProvider";
import { deleteBook, updateBook, updateBookCover } from "@/app/lib/api/book.api";
import { Book } from "@/app/lib/types";
import { generateCoverUrl } from "@/app/lib/utils/cover";
import { useRouter } from "next/navigation";
import { useState } from "react";

const saveErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Could not save changes.";

type Props = {
  book: Book;
};

const EditBook = ({ book }: Props) => {
  const router = useRouter();
  const showToast = useAdminToast();
  const [title, setTitle] = useState(book.title);
  const [author, setAuthor] = useState(book.author);
  const [description, setDescription] = useState(book.description ?? '');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverVersion, setCoverVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const coverPreviewUrl = coverFile
    ? URL.createObjectURL(coverFile)
    : `${generateCoverUrl(book.id)}${coverVersion ? `?v=${coverVersion}` : ''}`;

  const handleCoverChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCoverFile(file);
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateBook(book.id, { title, author, description });
      if (coverFile) {
        await updateBookCover(book.id, coverFile);
        setCoverFile(null);
        setCoverVersion(Date.now());
      }
      showToast("success", "Changes saved.");
      router.refresh();
    } catch (error) {
      showToast("error", saveErrorMessage(error));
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
      showToast("success", "Book deleted.");
      router.push('/admin');
      router.refresh();
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Could not delete book.");
      setDeleting(false);
    }
  };

  return (
    <div className="admin-section">
      <div className="admin-book-header">
        <img
          className="admin-cover"
          src={coverPreviewUrl}
          alt={title}
          onLoad={() => {
            if (coverFile) URL.revokeObjectURL(coverPreviewUrl);
          }}
        />
      </div>
      <form className="admin-form" onSubmit={handleSave}>
        <div className="admin-field">
          <label htmlFor="edit-book-cover">Cover image</label>
          <input
            id="edit-book-cover"
            type="file"
            accept="image/png, image/jpeg"
            onChange={handleCoverChange}
            aria-label="book-cover"
          />
          {coverFile && (
            <p style={{ fontSize: '13px', color: '#666', marginTop: '0.35rem' }}>
              New cover selected — save changes to upload.
            </p>
          )}
        </div>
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
          <BookDescriptionEditor
            id="edit-book-description"
            ariaLabel="book-description"
            value={description}
            onChange={setDescription}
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