const ACT_PAGE = {};
{
  const lit = (c) => `color-mix(in oklab, ${c} 76%, var(--paper-lit))`;
  const box = (x, y, w, h, d, base) => `<path d="M${x},${y} l${d * 0.7},${-d * 0.5} h${w} l${-d * 0.7},${d * 0.5}z" fill="${lit(base)}"/><path d="M${x + w},${y} l${d * 0.7},${-d * 0.5} v${h} l${-d * 0.7},${d * 0.5}z" fill="color-mix(in oklab, ${base} 80%, var(--shade-ink))"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${base}"/>`;
  const env = (x, y, w, h, r) => `<g transform="translate(${x} ${y}) rotate(${r})">${box(0, 0, w, h, 3, "var(--paper)")}<path d="M1,1 L${w / 2},${h * 0.58} L${w - 1},1" fill="none" stroke="var(--paper-shade)" stroke-width="1.6"/></g>`;
  const ground = (cx, cy, w) => `<ellipse cx="${cx}" cy="${cy}" rx="${w}" ry="4" fill="var(--shadow-ink)"/>`;
  const ART = {
    archive: `${ground(54, 72, 38)}${env(30, 18, 30, 22, -8)}${env(50, 20, 28, 20, 9)}${box(20, 36, 62, 34, 12, "var(--kraft)")}${box(17, 30, 68, 9, 13, "var(--kraft)")}<rect x="38" y="48" width="26" height="12" rx="1.5" fill="var(--paper)"/>`,
    trash: `${ground(52, 73, 30)}${env(36, 12, 30, 22, 16)}<path d="M28,30 h48 l-6,42 h-36z" fill="var(--metal)"/><path d="M64,30 h12 l-6,42 h-9z" fill="var(--metal-shade)"/><rect x="25" y="26" width="54" height="7" rx="3.5" fill="var(--metal-lit)"/>`,
    unsubscribe: `${ground(52, 73, 36)}${box(20, 14, 58, 58, 9, "var(--u-accent)")}<rect x="24" y="33" width="50" height="16" rx="3" fill="var(--metal-lit)"/><g transform="rotate(-20 49 41)"><rect x="34" y="37" width="30" height="9" fill="var(--kraft)"/></g>`,
  };
  const art = (kind, stray) => `<svg viewBox="0 0 104 80" data-u="activity" aria-hidden="true">${ART[kind]}${stray ? env(76, 58, 26, 17, 14) : ""}</svg>`;
  const tiles = (n = ["1,248", "744", "32"]) => `<div class="tiles" data-u="activity">${[["archive", "Archived"], ["trash", "Trash"], ["unsubscribe", "Unsubscribed"]].map(([k, label], i) => `<span class="tile">${art(k)}<span>${label}</span><span class="n">${n[i]}</span></span>`).join("")}</div>`;
  const undoBtn = (label = "Undo") => `<span class="btn sm">${label}</span>`;
  const row = (kind, who, n, end = undoBtn(), note = "", alert = false) => `<div class="act">${art(kind, alert)}<div>${who}${note ? `<span class="note ${alert ? "alert" : ""}">${note}</span>` : ""}</div><span class="n">${n}</span><div class="end">${end}</div>${ICON.chev}</div>`;
  const day = (title, rows) => `<div style="margin-top:22px"><h2>${title}</h2>${rows}</div>`;
  const today = (first) => day("Today", `${first}${row("trash", "Daily Deals", "2")}${row("unsubscribe", "Harbor Weekly, Garden Supply +28", "30", "Can’t be undone")}`);
  const earlier = () => `${day("Yesterday", `${row("archive", "Cloud Monitor", "3", undoBtn(), "1 unchanged", true)}${row("trash", "Trail Outfitters, Daily Deals +9", "742")}`)}${day("Nov 12", row("archive", "Harbor Weekly, Reading Club +12", "1,204", undoBtn("Undo archive"), "2 unsubscribed"))}`;
  const first = () => row("archive", "Status Monitor, Build Alerts +3", "41", undoBtn(), "Automatic");
  const body = (followed = "") => `${tiles()}${followed}${today(first())}${earlier()}<div style="padding-top:12px"><span class="btn sm ghost">Show more</span></div>`;
  ACT_PAGE.body = body;
  const kept = (d, why) => `<div class="wr"><span class="mono">${d.slice(0, 2).toUpperCase()}</span><div class="ell"><b class="ell" style="display:block">${d}</b><span class="cap">${why}</span></div><span></span><span class="btn sm">Stop…</span></div>`;
  const followed = () => `<div style="margin-top:22px"><h2>Archived as they arrive</h2>${kept("sunday.example", "Kept writing after you unsubscribed")}${kept("offers.example", "No way to unsubscribe")}</div>`;
  const head = mast({ u: "activity", title: "Activity" });
  const page = (inner = body(), banner = head) => `${banner}<div class="pad" style="padding-top:8px">${inner}</div>`;
  const picks = [["Status Monitor", 14], ["Build Alerts", 12], ["Uptime Check", 8], ["Server Reports", 4], ["Release Notes", 3]];
  const sheet = () => `<div class="scrim"></div><div class="sheet" data-u="activity"><div class="row" style="gap:16px"><span style="width:84px">${art("archive")}</span><div class="grow"><h2 style="font:450 24px/1.2 var(--font-display)">41 archived</h2><div class="cap">Today at 10:42</div></div><span class="btn sm icon ghost" title="Close">${ICON.x}</span></div><div style="margin-top:14px"><span class="btn sm ghost">Pick none</span></div>${picks.map(([name, n]) => `<div class="pickrow"><span class="pick-box">${ICON.check}</span><span>${name}</span><span class="n">${n}</span></div>`).join("")}<div style="margin-top:14px"><span class="btn primary">Undo 41</span></div></div>`;
  const undoing = () => page(`${tiles()}${today(`<div class="act">${art("archive")}<div>Putting back 41 emails…</div><span></span><div class="meter"><i style="width:55%"></i></div></div>`)}${earlier()}`);
  const nothing = () => mast({ u: "activity", title: "Activity", pose: "sleepy", say: "Nothing yet", acts: `<span class="btn primary">Go to Overview</span>` });
  const empty = () => page(`${tiles(["0", "0", "0"])}<div style="margin-top:26px">${emptyP({ page: true, obj: "ledger", u: "activity", title: "Your changes show here." })}</div>`, nothing());
  screen("activity", "Tiles and days", "populated", () => shell("activity", page()), { note: "A tile filters the list and clears it. A row opens its senders." });
  screen("activity", "Archived as they arrive", "populated", () => shell("activity", page(body(followed()))), { note: "The senders Pochi archives on arrival, each with why. Stop keeps the sender. Unsubscribing that failed says so." });
  screen("activity", "One action’s senders", "populated", () => shell("activity", page() + sheet()), { note: "Every sender is picked; the one button follows the picks. An unsubscribe has no box." });
  screen("activity", "Undo in progress", "scanning", () => shell("activity", undoing()));
  screen("activity", "Nothing yet", "empty", () => shell("activity", empty()));
  screen("activity", "Narrow", "populated", () => shell("activity", page(), { narrow: true }));
}
