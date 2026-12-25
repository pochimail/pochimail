import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "overline",
            "caption",
            "ui",
            "body",
            "section",
            "title-sm",
            "title",
            "figure",
            "display",
          ],
        },
      ],
      "font-weight": [{ font: ["title"] }],
      tracking: [{ tracking: ["title"] }],
      rounded: [{ rounded: ["bar", "check"] }],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export const ROW_ACTION =
  "outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset";
