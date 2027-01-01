/* What each job shows during its turn: classes added to its drawing and its card, at set times. */

const one = <T extends Element>(selector: string, root: ParentNode): T => {
  const found = root.querySelector<T>(selector);
  if (found === null) throw new Error(`missing ${selector}`);
  return found;
};

export function createStories(
  arts: readonly HTMLElement[],
  jobs: readonly HTMLElement[],
  cheer: (seconds: number) => void,
) {
  let later: { left: number; run: () => void }[] = [];
  const after = (seconds: number, run: () => void) => later.push({ left: seconds, run });
  const job = (i: number) => jobs[i] as HTMLElement;
  const art = (i: number) => arts[i] as HTMLElement;
  /* the pointer comes to a button, presses it, and the button says what happened */
  const approve = (i: number, selector: string, at: number, then?: () => void) => {
    const card = one<HTMLElement>(".card", job(i));
    const cursor = one<SVGElement>(".cursor", card);
    const button = one<HTMLElement>(selector, card);
    const move = (x: number, y: number) => {
      cursor.style.transform = `translate(${x}px,${y}px)`;
    };
    after(at, () => {
      move(card.clientWidth * 0.82, card.clientHeight * 0.45);
      cursor.classList.add("show");
    });
    after(at + 0.05, () =>
      move(
        button.offsetLeft + button.offsetWidth * 0.66,
        button.offsetTop + button.offsetHeight * 0.55,
      ),
    );
    after(at + 0.85, () => button.classList.add("press"));
    after(at + 1.02, () => {
      button.classList.remove("press");
      button.classList.add("done");
      then?.();
    });
    after(at + 1.5, () => cursor.classList.remove("show"));
  };

  /* a letter drops into the drawing, then the card's late row comes in */
  const deliver = (i: number) => {
    const late = one(".late", job(i));
    art(i).classList.add("r");
    late.classList.add("gap");
    after(0.15, () => {
      art(i).classList.remove("r");
      art(i).classList.add("a");
    });
    after(1.25, () => {
      late.classList.remove("gap");
      cheer(1);
    });
  };

  /* one per job, in the order of the page */
  const stories: (() => void)[] = [
    () => deliver(0),
    () => {
      const act = one(".act", job(1));
      act.classList.add("ask");
      approve(1, ".go", 0.25, () => {
        act.classList.remove("ask");
        art(1).classList.add("a");
        cheer(1.2);
      });
    },
    () => {
      after(0.2, () => art(2).classList.add("a"));
      approve(2, ".save", 0.2, () => cheer(1));
      after(2.6, () => art(2).classList.remove("a"));
    },
    () => {
      art(3).classList.add("r");
      after(0.15, () => {
        art(3).classList.remove("r");
        art(3).classList.add("a");
      });
      for (const [step, shown] of [1, 2, 0].entries())
        after(0.9 + step * 0.6, () => {
          for (const [i, tile] of job(3).querySelectorAll(".kind").entries())
            tile.classList.toggle("picked", i === shown);
        });
    },
    () =>
      approve(4, ".undo-trash", 0.25, () => {
        art(4).classList.add("a");
        after(0.4, () => {
          art(4).classList.remove("a");
          art(4).classList.add("b");
          cheer(1);
        });
      }),
  ];

  return {
    /* starts a job's turn from the beginning */
    play(i: number) {
      later = [];
      art(i).classList.remove("a", "b");
      for (const el of job(i).querySelectorAll(".done, .press, .show, .gap, .ask"))
        el.classList.remove("done", "press", "show", "gap", "ask");
      stories[i]?.();
    },
    advance(seconds: number) {
      const due = later.filter((step) => {
        step.left -= seconds;
        return step.left <= 0;
      });
      later = later.filter((step) => step.left > 0);
      for (const step of due) step.run();
    },
    /* a story cut short finishes at once, so no card is left half done */
    finish(i: number) {
      while (later.length > 0) {
        const due = later.sort((a, b) => a.left - b.left);
        later = [];
        for (const step of due) step.run();
      }
      job(i).querySelector(".cursor")?.classList.remove("show");
    },
  };
}
