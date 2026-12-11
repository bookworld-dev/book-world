import DOMPurify from "isomorphic-dompurify";
import { isRichDescription } from "./bookDescription";

const ALLOWED_TAGS = [
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "s",
  "code",
  "ul",
  "ol",
  "li",
  "h2",
  "h3",
  "blockquote",
  "a",
];

export const sanitizeBookDescriptionHtml = (html: string) =>
  DOMPurify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR: ["href", "target", "rel"],
  });

export const bookDescriptionPreviewText = (description: string) => {
  if (!isRichDescription(description)) return description;
  return sanitizeBookDescriptionHtml(description).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
};