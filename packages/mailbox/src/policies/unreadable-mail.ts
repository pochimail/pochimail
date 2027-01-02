export const readFailed = (read: number, refused: number): boolean => read === 0 && refused > 1;
