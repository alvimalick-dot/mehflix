export const DEFAULT_CURRENCY = "PKR";
export const DEFAULT_TIMEZONE = "Asia/Karachi";
export const DEFAULT_ADVANCE_PERCENT = 20;

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export const ALLOWED_DOCUMENT_MIME = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;

export const ALLOWED_MEDIA_MIME = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
] as const;
