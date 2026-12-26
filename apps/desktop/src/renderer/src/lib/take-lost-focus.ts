export const takeLostFocus = (line: HTMLElement | null) => {
  if (document.activeElement === document.body) line?.focus();
};
