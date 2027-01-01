/**
 * Mail the provider will not hand over is left out. When it hands over none of several, the fault
 * is not in the mail, and calling the read complete would show an empty mailbox.
 */
export const readFailed = (read: number, refused: number): boolean => read === 0 && refused > 1;
