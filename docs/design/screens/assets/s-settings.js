{
  const sub = (on) => `<div class="subnav">${[["Accounts", "person"], ["Documents", "clip"], ["Appearance", "sun"], ["Privacy", "lock"]].map(([l, ic]) => `<div class="nav ${l === on ? "on" : ""}" style="${l === on ? "background:var(--muted)" : ""}">${ICON[ic]}<span>${l}</span></div>`).join("")}</div>`;
  const arow = (addr, color = "google", meta) => `<div class="arow"><span class="glyph"><span class="dot" style="background:var(--provider-${color}-blue)"></span></span><div style="min-width:0"><b class="ell" style="display:block">${addr}</b>${meta ? `<div class="cap">${meta}</div>` : ""}</div><span class="btn sm ghost">Remove…</span></div>`;
  const srow = (t, d, ctl) => `<div class="srow"><div style="min-width:0"><div class="ui">${t}</div>${d ? `<div class="cap">${d}</div>` : ""}</div>${ctl}</div>`;
  const body = (o = {}) => `${mast({ u: "settings", title: "Settings" })}<div class="pad" style="padding-top:8px"><div class="set" style="margin-top:12px">${sub("Accounts")}<div style="min-width:0">
    <div class="sblock"><div class="row" style="justify-content:space-between"><h2>Accounts</h2><span class="btn sm">${ICON.plus} Add an account</span></div>
      ${o.accounts ?? `${arow("me@example.com")}${arow("me@work.example")}`}</div>
    <div class="sblock"><h2>Documents</h2>${srow("Files go to", "", `<div class="row" style="gap:8px"><span class="crumb">${ICON.folder}<span>Documents</span>${ICON.chev}<span>Pochimail</span></span><span class="btn sm">Choose folder…</span></div>`)}</div>
    <div class="sblock"><h2>Appearance</h2>${srow("Theme", "", `<span class="seg"><span>System</span><span class="${UI.dark ? "" : "on"}">Light</span><span class="${UI.dark ? "on" : ""}">Dark</span></span>`)}${srow("Language", "", `<span class="chip">${ICON.globe} English ${ICON.down}</span>`)}</div>
    <div class="sblock"><h2>Privacy</h2>${srow("Accounts, history and settings on this computer", "", `<span class="btn sm">Erase everything…</span>`)}</div>
  </div></div></div>`;
  const signedOut = `${arow("me@example.com")}<div class="arow" style="border:1.5px dashed var(--ink-3);border-radius:12px;padding:10px 12px;margin:6px 0"><span class="glyph warn">${ICON.warn}</span><div style="min-width:0"><b class="ell" style="display:block">me@work.example</b><div class="cap">Signed out</div></div><span class="btn sm primary">Reconnect</span><span class="btn sm ghost">Remove…</span></div>`;
  const LONG = ["family.receipts.and.subscriptions.for.the.whole.household@example.com", "accounts-payable-department@long-company-name-international.example", "me@example.com", "me@work.example", "old-address-from-school@example.net", "shop@example.org"];
  const many = LONG.map(arow).join("");
  screen("settings", "All settings", "populated", () => shell("settings", body(), { tall: true }), { note: "One page, sections in a side list." });
  const outlook = `${arow("me@example.com")}${arow("me@work.example", "microsoft", "Outlook · can change")}`;
  screen("settings", "With an Outlook account", "populated", () => shell("settings", body({ accounts: outlook }), { tall: true }), { note: "An Outlook row says its provider and permission." });
  const imap = `${arow("me@example.com")}${arow("me@example.org", "google", "Email · can archive and delete")}`;
  screen("settings", "With another email account", "populated", () => shell("settings", body({ accounts: imap }), { tall: true }), { note: "Connected by server and password. Removing it says to delete the app password." });
  screen("settings", "An account signed out", "error", () => shell("settings", body({ accounts: signedOut }), { status: "error" }), { note: "Dashed = needs you, with the one fix first. The sidebar says the same thing." });
  screen("settings", "Six accounts, long addresses", "extreme", () => shell("settings", body({ accounts: many }), { tall: true, accounts: "All accounts · 6" }), { note: "Addresses cut with an ellipsis and show in full on hover." });
  const erase = (text, buttons) => () => shell("settings", `${body()}<div class="scrim"></div><div class="dlg"><h3>Erase everything on this computer?</h3><p class="ui muted">${text}</p><div class="row" style="justify-content:flex-end;gap:8px">${buttons}</div></div>`, { tall: true });
  screen("settings", "Erase everything", "confirm", erase("Pochimail revokes its access and deletes your accounts, history, rules, settings and AI models from this computer, then restarts. Past actions can’t be undone afterwards. Your email and saved files stay. This can’t be undone.", `<span class="btn">Cancel</span><span class="btn danger">Erase everything</span>`), { note: "Asks once. Saved files and mail are not touched." });
  screen("settings", "Erase: access not revoked", "error", erase("Google may still give Pochimail access to me@example.com. To remove it, open myaccount.google.com/linkedapps and choose Pochimail. This can’t be undone.", `<span class="btn danger">Finish erasing</span>`), { note: "Nothing on this computer is deleted until Finish." });
  screen("settings", "Narrow", "populated", () => shell("settings", body(), { narrow: true, tall: true }), { note: "At 720 the side list goes away; the sections stack." });
}
