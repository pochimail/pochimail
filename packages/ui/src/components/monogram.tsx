import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

type MonogramProps = Omit<React.ComponentProps<"span">, "children"> & {
  issuer: string;
};

const tones = ["bg-ink-1", "bg-ink-2"] as const;

const CJK = /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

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

function toneOf(issuer: string): (typeof tones)[number] {
  const sum = Array.from(issuer).reduce((total, char) => total + (char.codePointAt(0) ?? 0), 0);
  return tones[sum % tones.length] as (typeof tones)[number];
}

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
