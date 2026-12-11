"use client";

import { descriptionToEditorHtml, normalizeDescriptionHtml } from "@/app/lib/utils/bookDescription";
import Link from "@tiptap/extension-link";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useEffect } from "react";

type Props = {
  value: string;
  onChange: (html: string) => void;
  id?: string;
  ariaLabel?: string;
};

const BookDescriptionEditor = ({ value, onChange, id, ariaLabel }: Props) => {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Link.configure({
        openOnClick: false,
        autolink: true,
        HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" },
      }),
    ],
    content: descriptionToEditorHtml(value),
    immediatelyRender: false,
    onUpdate: ({ editor: activeEditor }) => {
      onChange(normalizeDescriptionHtml(activeEditor.getHTML()));
    },
    editorProps: {
      attributes: {
        class: "admin-rich-text__content",
        ...(id ? { id } : {}),
        ...(ariaLabel ? { "aria-label": ariaLabel } : {}),
      },
    },
  });

  useEffect(() => {
    if (!editor) return;
    const next = descriptionToEditorHtml(value);
    const current = normalizeDescriptionHtml(editor.getHTML());
    if (current !== normalizeDescriptionHtml(next)) {
      editor.commands.setContent(next, { emitUpdate: false });
    }
  }, [editor, value]);

  if (!editor) return null;

  const toggleLink = () => {
    const previous = editor.getAttributes("link").href as string | undefined;
    const href = window.prompt("Link URL", previous ?? "https://");
    if (href === null) return;
    if (!href.trim()) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: href.trim() }).run();
  };

  return (
    <div className="admin-rich-text">
      <div className="admin-rich-text__toolbar" role="toolbar" aria-label="Description formatting">
        <button
          type="button"
          className="admin-rich-text__btn"
          data-active={editor.isActive("bold")}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          Bold
        </button>
        <button
          type="button"
          className="admin-rich-text__btn"
          data-active={editor.isActive("italic")}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          Italic
        </button>
        <button
          type="button"
          className="admin-rich-text__btn"
          data-active={editor.isActive("bulletList")}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          Bullets
        </button>
        <button
          type="button"
          className="admin-rich-text__btn"
          data-active={editor.isActive("orderedList")}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        >
          Numbered
        </button>
        <button
          type="button"
          className="admin-rich-text__btn"
          data-active={editor.isActive("link")}
          onClick={toggleLink}
        >
          Link
        </button>
      </div>
      <EditorContent editor={editor} />
    </div>
  );
};

export default BookDescriptionEditor;