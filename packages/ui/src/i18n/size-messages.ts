/** Size copy per locale. Plain objects, like summary-messages.ts, so the catalogs can spread it in. */
export const sizeMessages = {
  en: {
    "overview.size.gb": { text: "{size, number} GB", params: ["size"] },
    "overview.size.mb": { text: "{size, number} MB", params: ["size"] },
    "overview.size.kb": { text: "{size, number} kB", params: ["size"] },
  },
  fr: {
    "overview.size.gb": { text: "{size, number} Go", params: ["size"] },
    "overview.size.mb": { text: "{size, number} Mo", params: ["size"] },
    "overview.size.kb": { text: "{size, number} ko", params: ["size"] },
  },
  ja: {
    "overview.size.gb": { text: "{size, number} GB", params: ["size"] },
    "overview.size.mb": { text: "{size, number} MB", params: ["size"] },
    "overview.size.kb": { text: "{size, number} KB", params: ["size"] },
  },
} as const;
