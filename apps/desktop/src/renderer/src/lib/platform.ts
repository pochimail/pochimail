/** True in the macOS desktop shell, where shortcuts use ⌘. Renderer-only hint; main decides the frame from process.platform. */
export const isMacDesktop = (): boolean => /Macintosh/.test(navigator.userAgent);
