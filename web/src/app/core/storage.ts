/** Finds the small memory of the browser, or nothing when the reader's settings refuse it. */
export function storageOf(window: Window | null): Storage | null {
  try {
    return window?.localStorage ?? null;
  } catch {
    return null;
  }
}
