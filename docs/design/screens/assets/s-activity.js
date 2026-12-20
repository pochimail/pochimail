const ACT_PAGE = {};
{
  const days = [3, 0, 5, 2, 8, 1, 0, 4, 12, 3, 0, 2, 6, 1, 9, 0, 3, 2, 14, 4, 1, 0, 7, 3, 2, 18, 5, 0, 6, 11];
  const act = (g, title, meter, time, end, cls = "") => `<div class="act"><span class="g ${cls}">${ICON[g]}</span><div style="min-width:0"><b class="ell" style="display:block">${title}</b></div><div>${meter}</div><span class="time">${time}</span><div class="end">${end}</div></div>`;
  const m = (ok, failed = 0) => `<div class="meter" title="${fmt(ok)} changed${failed ? `, ${fmt(failed)} not` : ""}"><i style="width:${(ok / (ok + failed)) * 100}%"></i>${failed ? `<b style="width:${Math.max(4, (failed / (ok + failed)) * 100)}%"></b>` : ""}</div>`;
  const sum = (a, d = days) => `<div class="sum">
    <div><div class="fig">${a}</div><div class="cap">emails handled in 30 days</div></div>
    <div style="justify-self:end;min-width:0"><div class="days" aria-label="Emails handled per day, last 30 days">${d.map((v, i) => `<i class="${i === 29 ? "today" : ""}" style="height:${Math.max(2, (v / Math.max(1, ...d)) * 60)}px"></i>`).join("")}</div>
    <div class="row cap" style="justify-content:space-between;margin-top:6px;gap:10px"><span>Nov 10</span><span>Today</span></div></div></div>`;
  const filters = (a = 6, b = 1) => `<div class="row wrap" style="gap:8px;margin-top:22px"><span class="chip on">All</span><span class="chip">Can undo <span class="n">${a}</span></span><span class="chip">Needs a look <span class="n">${b}</span></span></div>`;
  const head = mast({ u: "activity", title: "Activity", sub: "Everything I did, and what you can undo" });
  const today = () => `<div style="margin-top:26px"><div class="row" style="justify-content:space-between;flex-wrap:wrap"><h2>Today</h2><span class="cap">Undo works while your provider keeps the Trash, about 30 days.</span></div>
    ${act("warn", "Archived 3 of 4 alert emails", m(3, 1), "10:42", `<span class="btn sm ghost">Undo 3</span>`, "warn")}
    <div class="subnote"><div class="subrow">${ICON.warn}<span class="grow">1 email didn’t change. Nothing was lost; it is still in your inbox.</span></div></div>
    ${act("trash", "Moved 742 promotions to the Trash", m(742), "10:31", `<span class="btn sm">Undo</span>`)}
    ${act("unsub", "Left 37 newsletters and archived 13,232 emails", m(13232), "9:58", `<span class="cap row" style="gap:4px;white-space:nowrap">${ICON.lock} Unsubscribe is final</span><span class="btn sm ghost">Undo archive</span>`)}</div>`;
  const yesterday = () => `<div style="margin-top:22px"><h2>Yesterday</h2>
    ${act("warn", "Couldn’t archive 12 emails · nothing changed", m(0, 12), "5:12", "", "warn")}</div>`;
  const earlier = () => `<div style="margin-top:22px"><h2>Earlier this month</h2>
    ${act("archive", "Archived 2,830 alert emails", m(2830), "Dec 3", `<span class="btn sm">Undo</span>`)}
    ${act("trash", "Moved 1,204 promotions to the Trash", m(1204), "Dec 1", `<span class="btn sm">Undo</span>`)}
    <div style="padding:10px 0;border-top:1px solid var(--border)"><span class="btn sm">Show more</span></div></div>`;
  const body = () => `${sum("4,212")}${filters()}${today()}${yesterday()}${earlier()}`;
  ACT_PAGE.body = body;
  const page = () => `${head}<div class="pad" style="padding-top:8px">${body()}</div>`;
  const undoing = () => `${head}<div class="pad" style="padding-top:8px">${sum("4,212")}${filters()}
    <div style="margin-top:26px"><h2>Today</h2>
    ${act("undo", "Putting back 742 promotions…", `<div class="meter"><i style="width:55%;background:var(--pick-ink)"></i></div>`, "10:31", "")}
    ${act("unsub", "Left 37 newsletters and archived 13,232 emails", m(13232), "9:58", `<span class="cap row" style="gap:4px;white-space:nowrap">${ICON.lock} Unsubscribe is final</span><span class="btn sm ghost">Undo archive</span>`)}</div>${yesterday()}${earlier()}
    <div class="toast"><span>Put back 742 promotions. They’re in your inbox again.</span></div></div>`;
  const empty = () => `${head}<div class="pad" style="padding-top:8px">
    ${sum("0", days.map(() => 0))}
    <div style="margin-top:26px">${emptyP({ page: true, obj: "ledger", u: "activity", title: "Nothing done yet", body: "Each act you confirm gets a line here, with what changed, when, and Undo." })}
      <div class="row" style="justify-content:center;margin-top:4px"><span class="btn">See Pochi’s plan</span></div></div>
    ${nextUp("How a line gets here", [{ obj: "pigeonholes", u: "cleanup", t: "You confirm a move", d: "In Clean up or from the plan on Overview" }, { obj: "stamp", u: "activity", t: "I write it down", d: "What changed, on which accounts, when" }, { obj: "ledger", u: "activity", t: "Undo for 30 days", d: "Unsubscribe is the one act that is final" }])}</div>`;
  const many = Array.from({ length: 10 }, (_, i) => act(i % 3 === 0 ? "archive" : i % 3 === 1 ? "trash" : "unsub", i === 1 ? "Moved 104,882 promotions from 3,412 senders to the Trash across all three accounts, after you approved" : `${["Archived", "Moved", "Left"][i % 3]} ${fmt(2400 * (i + 1))} ${["alert emails", "promotions to the Trash", "newsletters and archived their emails"][i % 3]}`, m(2400 * (i + 1), i === 6 ? 1300 : 0), `${9 - (i % 9)}:${String((i * 7) % 60).padStart(2, "0")}`, i % 3 === 2 ? `<span class="cap row" style="gap:4px;white-space:nowrap">${ICON.lock} Final</span><span class="btn sm ghost">Undo archive</span>` : `<span class="btn sm">Undo</span>`)).join("");
  const extreme = () => `${head}<div class="pad" style="padding-top:8px">${sum("212,480", days.map((v) => v * 4))}${filters("1,240", "3")}<div style="margin-top:26px"><h2>This week</h2>${many}<div style="padding:10px 0;border-top:1px solid var(--border)"><span class="btn sm">Show more</span></div></div></div>`;
  screen("activity", "30 days, batch rows, a partial failure", "populated", () => shell("activity", page()), { note: "One confirmation is one row across accounts. Meter: ink = changed, hatch = didn’t. Dashed icon = needs a look. Unsubscribe rows say ‘final’ next to the archive Undo." });
  screen("activity", "Undo in progress", "scanning", () => shell("activity", undoing()), { note: "Undo is an act like any other: a working bar, then a toast that says where the emails are now." });
  screen("activity", "Nothing done yet", "empty", () => shell("activity", empty()), { note: "Explains what will appear and points to the plan." });
  screen("activity", "A year of acts, long names", "extreme", () => shell("activity", extreme(), { tall: true }), { note: "Six-digit figures fit; long titles cut with an ellipsis; the 30-day strip scales its bars." });
  screen("activity", "Narrow", "populated", () => shell("activity", page(), { narrow: true }), { note: "At 720 the meter and time fold away; the act and its buttons stay." });
}
