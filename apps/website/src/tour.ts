/* The home page's one moving thing: Pochi goes from job to job and that job plays. */
import { createPochi, type Spot } from "./pochi.ts";
import { createStories } from "./stories.ts";

const one = <T extends Element>(selector: string, root: ParentNode = document): T => {
  const found = root.querySelector<T>(selector);
  if (found === null) throw new Error(`missing ${selector}`);
  return found;
};
const all = <T extends Element>(selector: string, root: ParentNode = document): T[] => [
  ...root.querySelectorAll<T>(selector),
];
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const page = document.documentElement;
const stage = one<HTMLElement>(".stage");
const strip = one<HTMLElement>(".jobs");
const arts = all<HTMLElement>(".art", stage);
const jobs = all<HTMLElement>(".job", strip);
const dots = all<HTMLButtonElement>("[data-go]");
const pauseButton = one<HTMLButtonElement>(".pause");
const pochiBox = one<HTMLElement>(".pochi", stage);
const pochi = createPochi(pochiBox);
const stories = createStories(arts, jobs, pochi.cheer);
const stillness = matchMedia("(prefers-reduced-motion: reduce)");

/* The stylesheet decides the layout: below the wide one the drawings are stacked, and on phones the cards are a strip to swipe. */
const isStacked = () => arts[0]?.offsetLeft === arts[1]?.offsetLeft;
const isStrip = () => strip.scrollWidth > strip.clientWidth + 1;

const STAY_SECONDS = [3.6, 3.4, 3.4, 3.8, 3.6];
let current = 0;
let dwell = 0;
let auto = true;
let paused = false;
let held = false;

/* ---------- where Pochi stands ---------- */
let spots: Spot[] = [];
const pointer = { x: -999, y: -999, idle: 9 };

function measure() {
  const base = stage.getBoundingClientRect();
  let scale = 1;
  spots = arts.map((each) => {
    const svg = one("svg", each).getBoundingClientRect();
    scale = Math.min(svg.width / 260, svg.height / 180);
    const left = svg.left + (svg.width - 260 * scale) / 2;
    return { x: left + 50 * scale - base.left, floor: svg.bottom - 9 * scale - base.top };
  });
  const spot = spots[current];
  if (spot) pochi.stand(spot, scale);
}

function place(dt: number) {
  const spot = spots[current];
  if (!spot) return;
  const walking = pochi.walking;
  pochi.tick(dt, spot, !stillness.matches, pointer.idle < 1.5 ? pointer : undefined);
  if (walking && !pochi.walking) arrive();
}

/* ---------- the tour ---------- */
function mark() {
  for (const group of [arts, jobs])
    for (const [i, each] of group.entries()) each.classList.toggle("on", i === current);
  for (const [i, dot] of dots.entries()) dot.setAttribute("aria-current", String(i === current));
}

function arrive() {
  pochi.land();
  dwell = 0;
  stories.play(current);
}

function go(i: number) {
  if (i === current) return;
  stories.finish(current);
  const from = current;
  current = i;
  mark();
  if (stillness.matches) {
    measure();
    place(0);
  } else if (isStacked()) {
    measure();
    pochi.hop(i > from ? 8 : -8);
    arrive();
  } else {
    const spot = spots[i];
    if (spot) pochi.walk(spot);
  }
}

function centre(i: number, behavior: ScrollBehavior) {
  if (!isStrip()) return;
  const card = jobs[i] as HTMLElement;
  strip.scrollTo({ left: card.offsetLeft - (strip.clientWidth - card.offsetWidth) / 2, behavior });
}

function show(i: number) {
  go(i);
  centre(i, stillness.matches ? "auto" : "smooth");
}

/* The buttons say what pressing them does; a touch stops the tour from moving on by itself. */
function playState() {
  pauseButton.dataset.playing = String(auto && !paused);
  page.toggleAttribute("data-paused", paused);
  pochiBox.dataset.animated = String(!(paused || stillness.matches));
}
function takeOver() {
  auto = false;
  playState();
}

for (const group of [arts, jobs, dots])
  for (const [i, el] of group.entries()) {
    el.addEventListener("click", () => show(i));
    el.addEventListener("pointerup", (event) => {
      if (event.pointerType !== "mouse") takeOver();
    });
    el.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "mouse" || group === dots) return;
      held = true;
      if (!isStacked() && !stillness.matches) go(i);
    });
    el.addEventListener("pointerleave", () => {
      held = false;
    });
  }

/* A swipe on the cards: whichever card comes to rest in the middle is the job to show. */
let settling: number | undefined;
strip.addEventListener("scroll", () => {
  window.clearTimeout(settling);
  settling = window.setTimeout(() => {
    if (!isStrip()) return;
    const middle = strip.scrollLeft + strip.clientWidth / 2;
    const distance = (el: HTMLElement) => Math.abs(el.offsetLeft + el.offsetWidth / 2 - middle);
    const gaps = jobs.map(distance);
    const nearest = gaps.indexOf(Math.min(...gaps));
    if (nearest === current) return;
    takeOver();
    go(nearest);
  }, 120);
});

/* A swipe on the drawing does the same. */
let swipeFrom: number | undefined;
stage.addEventListener("pointerdown", (event) => {
  swipeFrom = event.pointerType === "mouse" ? undefined : event.clientX;
});
stage.addEventListener("pointerup", (event) => {
  if (swipeFrom === undefined || !isStacked()) return;
  const moved = event.clientX - swipeFrom;
  if (Math.abs(moved) < 40) return;
  takeOver();
  show(clamp(current - Math.sign(moved), 0, jobs.length - 1));
});

pauseButton.addEventListener("click", () => {
  if (auto && !paused) paused = true;
  else {
    paused = false;
    auto = true;
  }
  playState();
});
addEventListener("pointermove", (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.idle = 0;
});
one(".get").addEventListener("pointerenter", () => {
  pochi.cheer(1.5);
  pochi.hop();
});

let resizing: number | undefined;
addEventListener("resize", () => {
  window.clearTimeout(resizing);
  resizing = window.setTimeout(() => {
    centre(current, "auto");
    measure();
    if (stillness.matches) place(0);
  }, 150);
});

let last = performance.now();
function frame(now: number) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (!(paused || stillness.matches)) {
    pointer.idle += dt;
    stories.advance(dt);
    if (!pochi.walking) {
      dwell += dt;
      if (auto && !held && dwell > (STAY_SECONDS[current] ?? 3.5))
        show((current + 1) % jobs.length);
    }
    place(dt);
  }
  requestAnimationFrame(frame);
}

stillness.addEventListener("change", () => {
  stories.finish(current);
  playState();
  measure();
  place(0);
});
document.fonts.ready.then(() => {
  measure();
  mark();
  playState();
  stage.dataset.ready = "";
  if (!stillness.matches) {
    arrive();
    pochi.hop();
  }
  place(0);
  requestAnimationFrame(frame);
});
