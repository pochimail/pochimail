import { Button } from "@pochimail/ui/components/button";
import { MastheadActs, MastheadSay } from "@pochimail/ui/components/masthead";
import { PochiPresence } from "@pochimail/ui/components/pochi-presence";
import type { ComponentProps } from "react";
import type { Notice, PageState } from "./page-state.ts";

/** What does not stop the page: a quiet line under its own sentence, with its way out. */
export function PageAside({ notice: { text, action } }: { readonly notice: Notice }) {
  return (
    <p
      aria-live="polite"
      className="m-0 mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1 pl-20.5 text-caption text-muted-foreground"
    >
      {text}
      {action !== undefined && (
        <Button variant="link" size="inline" onClick={action.run}>
          {action.label}
        </Button>
      )}
    </p>
  );
}

interface Sentence {
  readonly state: PageState;
  /** Lets the sentence take focus back once an act on the page is over. */
  readonly focus?: Pick<ComponentProps<"div">, "ref" | "tabIndex" | "className">;
}

export function PageSentence({ state: { pose, title, detail }, focus }: Sentence) {
  return (
    <MastheadSay pochi={<PochiPresence state={pose} size="sm" />} lead={detail} {...focus}>
      {title}
    </MastheadSay>
  );
}

export function PageActs({ state: { action, secondary } }: { readonly state: PageState }) {
  if (action === undefined) return null;
  return (
    <MastheadActs>
      <Button disabled={action.disabled} onClick={action.run}>
        {action.label}
      </Button>
      {secondary !== undefined && (
        <Button variant="ghost" className="text-muted-foreground" onClick={secondary.run}>
          {secondary.label}
        </Button>
      )}
    </MastheadActs>
  );
}

/** A page's banner under its title: the sentence, announced when it changes, its acts and aside. */
export function PageSay({ state }: { readonly state: PageState }) {
  return (
    <>
      <div role="status" aria-live="polite">
        <PageSentence state={state} />
      </div>
      <PageActs state={state} />
      {state.aside !== undefined && <PageAside notice={state.aside} />}
    </>
  );
}
