const SAFE_REDIRECT_REGEX = /^\/(?![/\\])[\w\-./?=&%]*$/;

/**
 * Validates relative post-auth redirect targets to block open redirects and control-character injections.
 */
export function safeRelativeRedirect(rawTarget: string | null | undefined, fallback = "/"): string {
  if (!rawTarget) return fallback;
  const trimmed = rawTarget.trim();
  if (!trimmed || /[\u0000-\u001f\u007f\\]/.test(trimmed)) return fallback;
  if (!SAFE_REDIRECT_REGEX.test(trimmed)) return fallback;
  return trimmed;
}

/**
 * Validates external links so only explicit https:// URLs are rendered as href attributes.
 */
export function safeHttpsUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

/**
 * Sanitizes client download filenames against path traversal, quotes, and control characters.
 */
export function sanitizeDownloadFilename(name: string, fallback = "medvita-export.txt"): string {
  const base = name
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\.{2,}/g, "")
    .replace(/[/\\:*?"<>|]+/g, "-")
    .replace(/^[-.]+/, "")
    .trim()
    .slice(0, 120);
  return base || fallback;
}

/**
 * Neutralizes spreadsheet formula triggers (=, +, -, @, tab, CR) when emitting CSV cells.
 */
export function neutralizeCsvCell(value: string): string {
  const clean = value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");
  return /^[=+\-@\t\r]/.test(clean) ? `'${clean}` : clean;
}
