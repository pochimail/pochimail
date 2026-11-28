const MAX_LENGTH = 120;

/** The attachment's name made safe to create in the person's folder: no path, no control characters, never empty. */
export function safeFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "";
  // biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what this removes.
  const cleaned = base.replace(/[\u0000-\u001f\u007f<>:"|?*]/g, "_").replace(/^\.+/, "");
  return cleaned.trim().slice(0, MAX_LENGTH) || "document";
}
