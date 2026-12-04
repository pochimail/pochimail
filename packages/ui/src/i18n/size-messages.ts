/** Size copy per locale. Plain objects, like summary-messages.ts, so the catalogs can spread it in. */
export const sizeMessages = {
  en: {
    "overview.size.gb": { text: "{size, number} GB", params: ["size"] },
    "overview.size.mb": { text: "{size, number} MB", params: ["size"] },
    "overview.size.underTenthMb": { text: "< 0.1 MB", params: [] },
  },
  fr: {
    "overview.size.gb": { text: "{size, number} Go", params: ["size"] },
    "overview.size.mb": { text: "{size, number} Mo", params: ["size"] },
    "overview.size.underTenthMb": { text: "< 0,1 Mo", params: [] },
  },
  ja: {
    "overview.size.gb": { text: "{size, number} GB", params: ["size"] },
    "overview.size.mb": { text: "{size, number} MB", params: ["size"] },
    "overview.size.underTenthMb": { text: "0.1 MB未満", params: [] },
  },
} as const;
