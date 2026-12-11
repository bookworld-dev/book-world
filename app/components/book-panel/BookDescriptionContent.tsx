"use client";

import { isRichDescription } from "@/app/lib/utils/bookDescription";
import { sanitizeBookDescriptionHtml } from "@/app/lib/utils/sanitizeBookDescription";

const toPlainParagraphs = (text: string) =>
  text.split(/\n+/).map((line) => line.trim()).filter(Boolean);

type PreviewProps = {
  description: string;
};

export const BookDescriptionPreview = ({ description }: PreviewProps) => {
  if (isRichDescription(description)) {
    const html = sanitizeBookDescriptionHtml(description);
    return (
      <div
        className="book-description is-preview book-description-rich"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return <p className="book-description is-preview">{description}</p>;
};

type DetailsProps = {
  description: string;
};

export const BookDescriptionDetails = ({ description }: DetailsProps) => {
  if (isRichDescription(description)) {
    const html = sanitizeBookDescriptionHtml(description);
    return (
      <div
        className="book-description book-description-rich"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return (
    <>
      {toPlainParagraphs(description).map((paragraph, index) => (
        <p
          key={index}
          className="book-description book-description-para"
          style={{ ["--para-index" as string]: index }}
        >
          {paragraph}
        </p>
      ))}
    </>
  );
};