{
  ICON.linked = I(`<path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1"/><path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1"/>`);

  /* Parcel tag and parcel: the only new objects, built with the kit's box, shadow and materials. */
  OBJ.tag = (x, y, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0,0 l11,-11 11,11 v30 h-22z" fill="var(--paper)" stroke="var(--paper-shade)" stroke-width="1.5"/><circle cx="11" cy="-2" r="3" fill="var(--u-accent)"/><path d="M5,11 h12 M5,18 h8" stroke="var(--paper-shade)" stroke-width="2.5" stroke-linecap="round"/></g>`;
  OBJ.parcel = (x, y, w = 62, h = 40) => `<g>${shadow(x + w / 2 + 6, y + 1, w / 2 + 10, 5)}${box(x, y - h, w, h, 14, "var(--kraft)")}<path d="M${x + w / 2},${y} v${-h} l10,-7 M${x},${y - h / 2} h${w}" fill="none" stroke="var(--string)" stroke-width="3"/></g>`;
  const thread = (d) => `<path d="${d}" fill="none" stroke="var(--string)" stroke-width="2.5" stroke-linecap="round"/>`;
  /* The key rack: each key and tag tied back to one letter, on the shared 540 x 196 stage. */
  SCENE.linked = () => scene(`
  ${box(316, 44, 196, 16, 8, "var(--kraft)")}
  ${[334, 378, 422, 466, 500].map((x) => `<circle cx="${x}" cy="61" r="4" fill="var(--metal-shade)"/>`).join("")}
  ${thread("M334,62 v14")}${OBJ.key(334, 82, 1.15, 90)}
  ${thread("M378,62 v24")}${OBJ.tag(367, 96, -5)}
  ${thread("M422,62 v10")}${OBJ.key(422, 78, 1.15, 90)}
  ${thread("M466,62 v30")}${OBJ.tag(455, 102, 6)}
  ${thread("M500,62 v16")}${OBJ.key(500, 84, 1, 90)}
  ${thread("M334,136 C320,156 310,160 296,164")}${thread("M422,132 C402,170 346,182 300,170")}
  <g class="mail-drop">${OBJ.envelope(248, 146, 62, 40, { r: -5 })}</g>${OBJ.parcel(432, 186, 66, 40)}
  <g class="far-prop">${OBJ.plant(206, 184)}${OBJ.bundle(122, 186, 3, 56)}</g>`, OBJ.windowLight(130, 0, 120, 176, 76));
  U_OF.linked = "linked";

  /* Kind objects: kit objects at icon size. */
  OBJICON.key = () => [`${shadow(56, 72, 36, 5)}${OBJ.tag(66, 40, 8)}${thread("M32,30 C44,8 72,10 77,29")}${OBJ.key(32, 42, 1.2, 50)}`, "0 0 110 84"];
  OBJICON.calendar = () => [`${shadow(58, 78, 36, 5)}${box(24, 18, 60, 58, 6, "var(--paper)")}<rect x="24" y="18" width="60" height="14" fill="var(--u-accent)"/><path d="M38,12 v12 M70,12 v12" stroke="var(--metal)" stroke-width="5" stroke-linecap="round"/>${[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => `<circle cx="${34 + c * 13}" cy="${43 + r * 11}" r="3.5" fill="${r === 1 && c === 2 ? "var(--u-accent)" : "var(--paper-shade)"}"/>`).join("")).join("")}`, "0 0 110 84"];
  OBJICON.parcel = () => [`${OBJ.parcel(20, 74, 62, 42)}`, "0 0 110 84"];

  const banner = (o) => mast({ u: "linked", title: "Connections", sayCls: "say-sm", size: 64, ...o });
  const tabs = (on) => `<div class="tabs3" role="tablist">${[["accounts", "key", "Accounts", 11], ["subscriptions", "calendar", "Subscriptions", 3], ["orders", "parcel", "Orders", 6]].map(([id, ob, label, n]) => `<div class="tab3 ${id === on ? "on" : ""}" role="tab" aria-selected="${id === on}">${objIcon(ob, "linked")}<span>${label}</span><span class="n">${n}</span></div>`).join("")}</div>`;
  const row = ([name, what, when, plan = ""]) => `<li><div class="two"><b class="ell" role="button" tabindex="0">${name}</b><span class="cap">${what}</span></div><span class="plan">${plan}</span><time class="cap">${when}</time>${ICON.chev}</li>`;
  const shelf = (title, rows) => `<section class="shelf2"><h2>${title}</h2><ul class="cos">${rows.map(row).join("")}</ul></section>`;
  const filters = (marks) => `<div class="row toolbar">${marks ? `<div class="seg"><span class="on">All</span><span>To close 1</span><span>Change address 1</span></div>` : ""}<span class="find">Find a company</span></div>`;
  const page = (say, on, body, marks = false) => `${banner({ pose: "idle", say })}<div class="pad cx" style="padding-top:14px">${tabs(on)}${filters(marks)}${body}</div>`;
  const accounts = () => page("11 accounts in your email.", "accounts",
  `${shelf("Newsletters never opened", [["Tuneloft", "Account created", "May 2024", `${ICON.unsub} 24 newsletters`]])}
  ${shelf("No account email for two years", [
    ["Cloudnest", "New sign-in", "September 2024", `${ICON.clip} 2 documents`], ["Quillpad", "Account created", "March 2023"], ["Ferry & Co", "Account created", "October 2022"],
    ["Glasshouse", "Password reset", "May 2021"], ["Birchmail", "Account created", "January 2020", "Marked to change address"], ["Mapfold", "Password reset", "October 2019", "Marked to close"]])}
  ${shelf("Account email in the last two years", [["Northbank", "New sign-in", "December 2026"], ["Paperkite", "Password reset", "February 2026"], ["Tramline Rail", "Account created", "June 2025"]])}
  <span class="btn ghost more">Show 2 closed accounts</span>`, true);
  const subscriptions = () => page("3 subscriptions in your email.", "subscriptions",
  `${shelf("No email this year", [["Parkside Gym", "Plan started", "February 2024"]])}${shelf("Still writing to you", [["Harbor Energy", "Plan started", "January 2024"], ["Reelbox", "Plan started", "January 2025"]])}`);
  const link = ([title, when]) => `<li><div class="two"><b role="button" tabindex="0">${title}</b><span class="cap">${when}</span></div>${ICON.ext}</li>`;
  const links = (title, rows, count = "") => `<h3>${title} <span class="cap">${count}</span></h3><ul class="links">${rows.map(link).join("")}</ul>`;
  const fact = (k, v) => `<div class="ledger"><span class="lbl" style="margin:0">${k}</span><span style="flex:1;margin:0 8px;border-bottom:1px dotted var(--border)"></span><span>${v}</span></div>`;
  const detail = () => `${accounts()}<div class="scrim"></div><aside class="sheet cx">
  <div class="row" style="justify-content:space-between;align-items:flex-start"><div><h2>Mapfold</h2><p class="cap">mapfold.example</p></div><span class="btn icon ghost" aria-label="Close">${ICON.x}</span></div>
  <div class="ask"><b>24 newsletters, none opened</b><span class="btn primary">Unsubscribe and archive 24 emails</span></div>
  <div>${fact("Emails", 26)}${fact("Opened", 1)}${fact("Last email", "October 2019")}${fact("Status", `<span class="btn sm" aria-expanded="true">Close ${ICON.down}</span>`)}</div>
  <div class="menu" role="menu"><div role="menuitemradio">Keep</div><div role="menuitemradio">Change address</div><div class="on" role="menuitemradio" aria-checked="true">Close<span style="margin-left:auto;display:flex">${ICON.check}</span></div><div role="menuitemradio">No status</div></div>
  ${links("Account emails", [["Password reset", "October 2019"], ["Account created", "August 2017"]])}
  ${links("Documents", [["Invoice", "September 2019"], ["Contract", "August 2017"]], 2)}
  <div class="row foot"><span class="btn">All emails ${ICON.chev}</span><span class="btn ghost" style="margin-left:auto">Not mine</span></div></aside>`;
  const emails = () => `${accounts()}<div class="scrim"></div><aside class="sheet cx">
  <div class="row" style="justify-content:space-between"><span class="btn sm icon ghost" title="Mapfold">${ICON.back}</span><h2 class="grow">mapfold.example</h2><span class="btn sm icon ghost" title="Close">${ICON.x}</span></div>
  <ul class="links">${[["Your October statement", "Oct 3, 2019"], ["Reset your password", "Oct 1, 2019"], ["What’s new this month", "Sep 12, 2019"]].map(link).join("")}</ul>
  <span class="btn ghost more">Show more</span></aside>`;
  const empty = () => `${banner({ pose: "reading", state: "thinking", say: "I’m still reading your email." })}<div class="pad">${emptyP({ page: true, obj: "key", u: "linked", title: "No connections yet", body: "Accounts, subscriptions and orders appear as I find them." })}</div>`;
  const connections = (content, o) => () => shell("connections", content(), o);
  screen("connections", "Accounts", "populated", connections(accounts));
  screen("connections", "Subscriptions", "populated", connections(subscriptions));
  screen("connections", "One account", "populated", connections(detail));
  screen("connections", "All emails of a company", "populated", connections(emails));
  screen("connections", "Narrow", "populated", connections(accounts, { narrow: true }));
  screen("connections", "Still reading", "scanning", connections(empty, { status: "scanning" }));
}
