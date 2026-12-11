const HTML_TAG = /<[a-z][\s\S]*?>/i;

export const isRichDescription = (value: string) => HTML_TAG.test(value);

export const descriptionToEditorHtml = (value: string) => {
  if (!value.trim()) return "";
  if (isRichDescription(value)) return value;
  return value
  .split(/\n+/)
  .map((line) => line.trim())
  .filter(Boolean)
  .map((line) => `<p>${escapeText(line)}</p>`)
  .join("");
};

export const normalizeDescriptionHtml = (html: string) => {
  const trimmed = html.trim();
  if (!trimmed || trimmed === "<p></p>") return "";
  return trimmed;
};

export const escapeText = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");