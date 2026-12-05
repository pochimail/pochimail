import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

type MonogramProps = Omit<React.ComponentProps<"span">, "children"> & {
  /** The issuer's name, as written: the letters are drawn from it. A blank name draws nothing. */
  issuer: string;
};

const tones = ["bg-ink-1", "bg-ink-2"] as const;

const CJK = /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

/** Up to two letters: the first letters of the first two words, or the first two letters of a single word. One character in Chinese, Japanese and Korean, where a letter is a whole syllable or word. */
function monogramOf(issuer: string): string {
  const words = issuer.trim().split(/\s+/).filter(Boolean);
  const first = Array.from(words[0] ?? "")[0] ?? "";
  if (CJK.test(first)) return first;
  const letters =
    words.length > 1
      ? words.slice(0, 2).map((word) => Array.from(word)[0] ?? "")
      : Array.from(words[0] ?? "").slice(0, 2);
  return letters.join("").toUpperCase();
}

/** The same issuer always gets the same tone, so a list of issuers is told apart without a second color. */
function toneOf(issuer: string): (typeof tones)[number] {
  const sum = Array.from(issuer).reduce((total, char) => total + (char.codePointAt(0) ?? 0), 0);
  return tones[sum % tones.length] as (typeof tones)[number];
}

/** An issuer's initials in a small round badge. Decorative: the name is written next to it. */
function Monogram({ issuer, className, ...props }: MonogramProps) {
  const letters = monogramOf(issuer);
  if (letters === "") return null;
  return (
    <span
      data-slot="monogram"
      aria-hidden="true"
      className={cn(
        "grid size-7 shrink-0 place-items-center rounded-full border-2 border-card text-overline font-semibold text-card forced-colors:border-[CanvasText]",
        toneOf(issuer),
        className,
      )}
      {...props}
    >
      {letters}
    </span>
  );
}

export { Monogram, type MonogramProps };
