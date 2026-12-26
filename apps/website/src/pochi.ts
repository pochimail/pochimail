/* How Pochi stands, walks, looks and smiles: the app's drawing, its layers moved from script. */

/* A place to stand: the point on the floor, in the stage's pixels. */
export type Spot = { readonly x: number; readonly floor: number };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function createPochi(box: HTMLElement) {
  const layers = (name: string) => [...box.querySelectorAll<SVGElement>(`[data-layer="${name}"]`)];
  const [look] = layers("look");
  const [openEyes, happyEyes] =
    look?.querySelectorAll<SVGElement>(':scope > [data-layer="fade"]') ?? [];
  const hands = layers("hand");
  const state = {
    x: 0,
    from: 0,
    to: 0,
    t: 0,
    duration: 0,
    lean: 0,
    squash: 0,
    hop: 0,
    walking: false,
  };
  const eyes = { x: 0, y: 0 };
  let width = 110;
  let happy = 0;
  let clock = 0;

  const lookAt = (x: number, y: number, dt: number) => {
    if (!look) return;
    const rect = box.getBoundingClientRect();
    const dx = x - (rect.left + rect.width / 2);
    const dy = y - (rect.top + rect.height * 0.6);
    const distance = Math.hypot(dx, dy) || 1;
    const reach = Math.min(1, distance / 260);
    const ease = Math.min(1, dt * 14);
    eyes.x += ((dx / distance) * 10 * reach - eyes.x) * ease;
    eyes.y += ((dy / distance) * 8 * reach - eyes.y) * ease;
    look.style.transform = `translate(${eyes.x.toFixed(2)}px,${eyes.y.toFixed(2)}px)`;
  };

  const face = (dt: number) => {
    happy -= dt;
    const glad = happy > 0;
    if (openEyes) openEyes.style.opacity = glad ? "0" : "1";
    if (happyEyes) happyEyes.style.opacity = glad ? "1" : "0";
    hands.forEach((hand, i) => {
      const side = i === 0 ? -1 : 1;
      hand.style.transform = glad
        ? `translate(${6 * side}px,-40px) rotate(${30 * side}deg)`
        : "none";
    });
  };

  /* returns how high off the floor this moment of a walk is */
  const stride = (dt: number) => {
    state.t += dt;
    const k = clamp(state.t / state.duration, 0, 1);
    const eased = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
    const steps = Math.max(2, Math.round(Math.abs(state.to - state.from) / 110));
    const x = state.from + (state.to - state.from) * eased;
    state.lean += (clamp((x - state.x) * 1.6, -10, 10) - state.lean) * Math.min(1, dt * 10);
    state.x = x;
    state.walking = k < 1;
    return Math.abs(Math.sin(eased * Math.PI * steps)) * 9;
  };

  return {
    get walking() {
      return state.walking;
    },
    /* stands at once, without walking there; scale is the drawing's */
    stand(spot: Spot, scale: number) {
      width = clamp(114 * scale, 90, 190);
      box.style.width = `${width}px`;
      state.x = spot.x;
      state.walking = false;
    },
    walk(spot: Spot) {
      state.from = state.x;
      state.to = spot.x;
      state.t = 0;
      state.duration = 0.75 + Math.abs(state.to - state.from) / 1400;
      state.walking = true;
    },
    hop(lean = 0) {
      state.hop = 1;
      state.lean = lean;
    },
    land() {
      state.squash = 0.14;
    },
    cheer(seconds: number) {
      happy = Math.max(happy, seconds);
    },
    /* one frame; breathes unless the visitor asked for stillness, and watches the pointer when it moved lately */
    tick(dt: number, spot: Spot, breathing: boolean, pointer?: { x: number; y: number }) {
      clock += dt;
      face(dt);
      const scale = width / 268;
      let lift = 0;
      if (state.walking) lift = stride(dt);
      else {
        state.x += (spot.x - state.x) * Math.min(1, dt * 12);
        state.lean *= 0.002 ** dt;
      }
      if (state.hop > 0) {
        lift += Math.sin(Math.PI * (1 - state.hop)) * 18;
        state.hop = Math.max(0, state.hop - dt * 2.2);
      }
      state.squash *= 0.004 ** dt;
      const breathe = breathing ? Math.sin(clock * 1.2) * 0.012 : 0;
      box.style.transformOrigin = `50% ${236 * scale}px`;
      box.style.transform = `translate(${(state.x - width / 2).toFixed(1)}px,${(spot.floor - 236 * scale - lift).toFixed(1)}px) rotate(${state.lean.toFixed(1)}deg) scale(${(1 + state.squash * 0.7 - breathe).toFixed(3)},${(1 - state.squash + breathe).toFixed(3)})`;
      const rect = box.getBoundingClientRect();
      if (state.walking)
        lookAt(rect.left + (state.to > state.from ? 600 : -500), rect.top + rect.height * 0.6, dt);
      else if (pointer) lookAt(pointer.x, pointer.y, dt);
      else lookAt(rect.left + rect.width * 1.6, rect.top + rect.height * 1.2, dt);
    },
  };
}
