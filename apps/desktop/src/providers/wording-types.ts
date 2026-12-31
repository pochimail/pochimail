import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";

/** A provider's own words about getting its password; what every provider shares stays in ui. */
export type ProviderWording = Readonly<
  Record<
    UserLocale,
    {
      readonly steps: readonly string[];
      /** Where the provider has its own word for the password field. */
      readonly passwordLabel?: string;
      /** What a refused password says, where the shared sentence would not do. */
      readonly refused?: string;
    }
  >
>;
