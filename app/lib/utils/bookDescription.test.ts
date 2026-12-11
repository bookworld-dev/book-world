import { describe, expect, it } from "vitest";
import {
  descriptionToEditorHtml,
  isRichDescription,
  normalizeDescriptionHtml,
} from "./bookDescription";
import { bookDescriptionPreviewText, sanitizeBookDescriptionHtml } from "./sanitizeBookDescription";

describe("bookDescription", () => {
  it("detects rich html", () => {
    expect(isRichDescription("<p>Hi</p>")).toBe(true);
    expect(isRichDescription("Plain text")).toBe(false);
  });

  it("converts plain text to editor html", () => {
    expect(descriptionToEditorHtml("Line one\n\nLine two")).toBe("<p>Line one</p><p>Line two</p>");
  });

  it("normalizes empty editor html", () => {
    expect(normalizeDescriptionHtml("<p></p>")).toBe("");
  });
});

describe("sanitizeBookDescription", () => {
  it("strips scripts from rich html", () => {
    const safe = sanitizeBookDescriptionHtml('<p>Hi</p><script>alert(1)</script>');
    expect(safe).toBe("<p>Hi</p>");
  });

  it("builds preview text from rich html", () => {
    expect(bookDescriptionPreviewText("<p><strong>Title</strong> body</p>")).toBe("Title body");
  });
});