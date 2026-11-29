export type Block =
  | { readonly p: string }
  | { readonly ul: readonly string[] }
  | { readonly quote: string }
  | {
      readonly table: {
        readonly head: readonly [string, string, string];
        readonly rows: readonly (readonly [string, string, string])[];
      };
    };

type Section = {
  readonly id: string;
  readonly title: string;
  readonly blocks: readonly Block[];
};

/** One language's policy. Ids are the same in every language, so a link to `#limited-use` works in all of them. */
export type Policy = readonly Section[];

/** The sentence Google's review looks for, verbatim. It is never translated. */
export const LIMITED_USE =
  "Pochimail's use and transfer to any other app of information received from Google APIs will adhere to the Google API Services User Data Policy, including the Limited Use requirements.";
