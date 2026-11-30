// Handing a link to the visitor, worked out apart from the page so that it can be tested.

/** The part of the browser's clipboard this needs (absent on a page not served securely, and in some browsers). */
export interface ClipboardLike { writeText?: (text: string) => Promise<void> }

/**
 * Put a link on the clipboard, and say which way it went: 'copied', or 'shown' when the browser has no clipboard
 * to write to or will not allow it (a page not served securely, a browser that asks and is told no, a frame).
 * Then `show` is called with the link, for the page to put in front of the visitor to copy by hand. It used to be
 * that a refusal was an error nobody caught and no clipboard was silence: either way the button did nothing.
 */
export async function shareLink(url: string, clipboard: ClipboardLike | undefined | null, show: (url: string) => void): Promise<'copied' | 'shown'> {
  if (clipboard && typeof clipboard.writeText === 'function') {
    try { await clipboard.writeText(url); return 'copied'; } catch { /* refused: shown instead */ }
  }
  show(url);
  return 'shown';
}
