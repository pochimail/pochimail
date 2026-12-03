// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { EventOf, OutputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { App } from "../../app/app.tsx";
import { createAppRouter } from "../../router.tsx";

afterEach(cleanup);

type Overview = OutputOf<"overview.get">;
const empty: Overview = {
  scanned: 0,
  toReview: 0,
  waiting: 0,
  deadlines: 0,
  important: 0,
  oldestWaitingDays: 0,
  cleanable: [],
  figures: {
    archived: 0,
    savedCount: 0,
    savedSize: 0,
    deletableSize: 0,
    unsubscribed: 0,
    totalSize: 0,
  },
};
const sorted: Overview = {
  scanned: 1000,
  toReview: 10,
  waiting: 7,
  deadlines: 1,
  important: 2,
  oldestWaitingDays: 9,
  cleanable: [
    { category: "newsletter", count: 300 },
    { category: "notification", count: 120 },
  ],
  figures: {
    archived: 120,
    savedCount: 412,
    savedSize: 1_200_000_000,
    deletableSize: 3_100_000_000,
    unsubscribed: 120,
    totalSize: 6_400_000_000,
  },
};

const smallSizes: Overview = {
  ...sorted,
  scanned: 24,
  cleanable: [{ category: "promotion", count: 6 }],
  figures: {
    archived: 3,
    savedCount: 4,
    savedSize: 2_400_000,
    deletableSize: 12_000_000,
    unsubscribed: 2,
    totalSize: 40_000_000,
  },
};

const setup = (
  initial: Record<string, Overview>,
  path = "/overview",
  locale?: "en" | "fr" | "ja",
  noAccounts = false,
) => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  const state = {
    overviews: structuredClone(initial),
    asked: [] as (string | undefined)[],
    calls: [] as string[],
    /** The worker's live scan jobs; Pause and Resume change them like the real runner does. */
    jobs: [] as OutputOf<"scan.status">,
    failOverview: false,
    noAccounts,
    statusAsked: 0,
    stopped: 0,
    emitters: new Map<string, ((e: EventOf<"scan.progress">) => void)[]>(),
    /** Sends progress once the screen has subscribed for that account. */
    progress: async (event: EventOf<"scan.progress">) => {
      await waitFor(() => expect(state.emitters.has(event.accountId)).toBe(true));
      for (const emit of state.emitters.get(event.accountId) ?? []) emit(event);
    },
  };
  serveRpc(fromDomPort(port2), {
    procedures: {
      "review.senders": () => ({ total: 0, items: [], nextCursor: null }),
      "app.state": () => ({ status: "ready" as const, hasConnectedAccount: true, needsReauth: [] }),
      "device.name": () => "device" as const,
      "accounts.list": () =>
        state.noAccounts
          ? []
          : [
              { id: "a1", provider: "google" as const, displayName: "ann@example.test" },
              { id: "a2", provider: "microsoft" as const, displayName: "ann@work.example.test" },
            ],
      "scan.start": ({ accountId }) => {
        state.calls.push(`start:${accountId}`);
        return { jobId: `job-${accountId}` };
      },
      "mailbox.types": () => ({
        personal: 0,
        transactional: 0,
        notification: 0,
        newsletter: 0,
        promotion: 0,
      }),
      "scan.status": ({ accountIds }) => {
        state.statusAsked++;
        return state.jobs.filter((j) => accountIds.includes(j.accountId));
      },
      "overview.get": ({ accountId }) => {
        state.asked.push(accountId);
        if (state.failOverview) throw new Error("down");
        return state.overviews[accountId ?? "all"] ?? empty;
      },
      "digest.get": () => ({ ready: false, itemCount: 0, archived: 0, saved: 0, unsubscribed: 0 }),
      "settings.get": () => ({
        autonomy: "suggest" as const,
        capabilities: {
          "catch-what-matters": true,
          declutter: true,
          organize: true,
          "save-documents": true,
        },
        notifications: true,
        ...(locale !== undefined ? { locale } : {}),
      }),
      "scan.pause": ({ jobId }) => {
        state.calls.push(`pause:${jobId}`);
        state.jobs = state.jobs.map((j) => (j.jobId === jobId ? { ...j, status: "paused" } : j));
      },
      "scan.resume": ({ jobId }) => {
        state.calls.push(`resume:${jobId}`);
        state.jobs = state.jobs.map((j) => (j.jobId === jobId ? { ...j, status: "running" } : j));
      },
    },
    subscriptions: {
      "app.events": () => undefined,
      "scan.progress": ({ accountId }, emit) => {
        state.emitters.set(accountId, [...(state.emitters.get(accountId) ?? []), emit]);
        return () => {
          state.stopped++;
        };
      },
    },
  });
  const client = createRpcClient(fromDomPort(port1));
  const router = createAppRouter(
    { getWorkerClient: () => Promise.resolve(client) },
    { initialEntries: [path] },
  );
  render(<App workerClient={client} router={router} />);
  return Object.assign(state, { router });
};

const reviewButton = (rowLabel: string) => {
  const row = screen.getByText(rowLabel).closest("li");
  if (row === null) throw new Error(`No row for ${rowLabel}`);
  return within(row).getByRole("button", { name: /^See / });
};

describe("overview", () => {
  it("shows the figures the worker computed, hiding rows that are zero (guards zeros in a ledger)", async () => {
    setup({ all: sorted });
    expect(await screen.findByRole("heading", { level: 1, name: "Overview" })).toBeTruthy();
    expect(await screen.findByText("people are waiting on you")).toBeTruthy();
    expect(screen.getByText("The oldest has waited 9 days")).toBeTruthy();
    expect(screen.getByText("Unsubscribe from newsletters")).toBeTruthy();
    expect(screen.getByText("Archive alert emails")).toBeTruthy();
    expect(screen.getByText("Automated, not from people")).toBeTruthy();
    expect(screen.queryByText("Move old promotions to Trash")).toBeNull();
    expect(
      screen.getByText(
        "Nothing changes until you approve it. Emails that look important are never selected.",
      ),
    ).toBeTruthy();
  });

  // Guards: the cumulative archived/saved/unsubscribed figures and the deletable GB headline (#114).
  it("shows the archived, saved and unsubscribed figures with the deletable size apart from the clean-up list", async () => {
    setup({ all: sorted });
    expect(await screen.findByText("emails archived")).toBeTruthy();
    expect(screen.getByText("attachments saved · 1.2 GB")).toBeTruthy();
    expect(screen.getByText("newsletters unsubscribed")).toBeTruthy();
    expect(screen.getByText("3.1 GB you can free, out of 6.4 GB")).toBeTruthy();
    expect(screen.getByText("412")).toBeTruthy();
  });

  // Guards: small fixture sizes rendering as "0 GB you can free" and "attachments saved · 0 GB".
  it("shows MB below 1 GB in every locale", async () => {
    setup({ all: smallSizes });
    expect(await screen.findByText("12 MB you can free, out of 40 MB")).toBeTruthy();
    expect(screen.getByText("attachments saved · 2.4 MB")).toBeTruthy();
    expect(screen.queryByText(/0 GB/)).toBeNull();
    cleanup();

    setup({ all: smallSizes }, "/overview", "fr");
    expect(await screen.findByText("12 Mo à libérer, sur 40 Mo")).toBeTruthy();
    expect(screen.getByText("pièces jointes enregistrées · 2,4 Mo")).toBeTruthy();
    cleanup();

    setup({ all: smallSizes }, "/overview", "ja");
    expect(await screen.findByText("合計40 MBのうち、12 MBを空けられます。")).toBeTruthy();
    expect(screen.getByText("保存した添付ファイル · 2.4 MB")).toBeTruthy();
  });

  // Guards: the definition term following its value in the figure grid's DOM.
  it("renders each figure as a term before its number", async () => {
    setup({ all: sorted });
    await screen.findByText("emails archived");
    const cells = screen
      .getAllByRole("definition")
      .map((node) => node.parentElement)
      .filter((node) => node !== null);
    expect(cells.length).toBeGreaterThan(0);
    for (const cell of cells) {
      expect(cell.firstElementChild?.tagName).toBe("DT");
      expect(cell.lastElementChild?.tagName).toBe("DD");
      expect(cell.lastElementChild?.className).toContain("order-first");
    }
  });

  it("formats the figures and the deletable size in French and Japanese (guards English-only sizes)", async () => {
    setup({ all: sorted }, "/overview", "fr");
    expect(await screen.findByText("emails archivés")).toBeTruthy();
    expect(screen.getByText("pièces jointes enregistrées · 1,2 Go")).toBeTruthy();
    expect(screen.getByText("3,1 Go à libérer, sur 6,4 Go")).toBeTruthy();
    cleanup();
    setup({ all: sorted }, "/overview", "ja");
    expect(await screen.findByText("アーカイブしたメール")).toBeTruthy();
    expect(screen.getByText("保存した添付ファイル · 1.2 GB")).toBeTruthy();
    expect(screen.getByText("合計6.4 GBのうち、3.1 GBを空けられます。")).toBeTruthy();
  });

  it("hides the figures area when no action has happened and nothing is deletable (guards a ledger of zeros)", async () => {
    setup({ all: { ...empty, scanned: 40 } });
    expect(await screen.findByText(/^Nothing needs you right now\./)).toBeTruthy();
    expect(screen.queryByText("emails archived")).toBeNull();
    expect(screen.queryByText(/you can free/)).toBeNull();
  });

  it("changes figures in place when a progress event arrives, without going back to a loading state (guards flicker and stale numbers)", async () => {
    const state = setup({ all: { ...sorted, waiting: 7 } });
    state.jobs = [
      { accountId: "a1", jobId: "j1", status: "running", processed: 500 },
      { accountId: "a2", jobId: "j2", status: "running", processed: 0 },
    ];
    await screen.findByText("people are waiting on you");
    state.overviews.all = { ...sorted, waiting: 8, toReview: 11 };
    await state.progress({ accountId: "a1", phase: "classifying", processed: 500, total: 1000 });
    await state.progress({ accountId: "a2", phase: "classifying", processed: 0, total: 1000 });

    await waitFor(() => expect(screen.getByText("8")).toBeTruthy(), { timeout: 3000 });
    expect(screen.queryByRole("status", { name: "Loading your overview" })).toBeNull();
    expect(await screen.findByText("500 / 2,000 emails")).toBeTruthy();
    expect(
      screen.getByRole("progressbar", { name: "Scanning…" }).getAttribute("aria-valuenow"),
    ).toBe("25");
  });

  // Guards: a scan whose total no provider reports being announced as "Scanning 0%" and drawn as an empty bar.
  it("shows an indeterminate bar and no percentage while the scan total is unknown", async () => {
    const state = setup({ all: sorted });
    state.jobs = [{ accountId: "a1", jobId: "j1", status: "running", processed: 0 }];
    await screen.findByText("people are waiting on you");
    await state.progress({ accountId: "a1", phase: "classifying", processed: 200, total: null });
    await screen.findByText("200 emails so far");
    expect(document.body.textContent).not.toContain("0%");
    const bar = screen.getByRole("progressbar", { name: "Syncing your email" });
    expect(bar.hasAttribute("aria-valuenow")).toBe(false);
    expect((bar.firstElementChild as HTMLElement).style.width).toBe("40%");
  });

  // Guards: the sorted count falling when one account finishes and leaves the worker's live jobs while another still scans.
  it("never lowers the sorted count when an account finishes during a scan", async () => {
    const state = setup({ all: sorted });
    state.jobs = [
      { accountId: "a1", jobId: "j1", status: "running", processed: 0 },
      { accountId: "a2", jobId: "j2", status: "running", processed: 0 },
    ];
    await screen.findByText("people are waiting on you");
    await state.progress({ accountId: "a1", phase: "classifying", processed: 200, total: null });
    await state.progress({ accountId: "a2", phase: "classifying", processed: 160, total: null });
    await screen.findByText("360 emails so far");

    const counts: number[] = [];
    const read = () => {
      const text = document.querySelector('[data-slot="scan-dock-count"]')?.textContent;
      if (text) counts.push(Number.parseInt(text.replace(",", ""), 10));
    };
    new MutationObserver(read).observe(document.body, {
      childList: true,
      characterData: true,
      subtree: true,
    });

    const asked = state.statusAsked;
    state.jobs = [state.jobs[1] as (typeof state.jobs)[number]];
    await state.progress({ accountId: "a1", phase: "done", processed: 200, total: 200 });
    await waitFor(() => expect(state.statusAsked).toBeGreaterThan(asked));
    await state.progress({ accountId: "a2", phase: "classifying", processed: 180, total: null });
    await screen.findByText("380 emails so far");

    expect(counts.length).toBeGreaterThan(0);
    expect(Math.min(...counts)).toBeGreaterThanOrEqual(360);
  });

  it("pauses and resumes only live jobs through the worker, never starting a scan (guards Pause that restarts finished scans or a lookup that resumes)", async () => {
    const user = userEvent.setup();
    const state = setup({ all: sorted });
    state.jobs = [{ accountId: "a1", jobId: "job-a1", status: "running", processed: 10 }];
    await screen.findByText("people are waiting on you");

    await user.click(await screen.findByRole("button", { name: "Pause scan" }));
    expect(await screen.findByRole("button", { name: "Resume" })).toBeTruthy();
    expect(screen.getByText(/^Paused/, { selector: '[data-slot="scan-dock-title"]' })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Resume" }));
    expect(await screen.findByRole("button", { name: "Pause scan" })).toBeTruthy();
    expect(state.calls).toEqual(["pause:job-a1", "resume:job-a1"]);
  });

  it("shows Resume when the screen opens while the worker's scan is paused (guards pause state kept only in the component, stranding the scan after a reload)", async () => {
    const state = setup({ all: sorted });
    state.jobs = [{ accountId: "a1", jobId: "job-a1", status: "paused", processed: 400 }];
    expect(await screen.findByRole("button", { name: "Resume" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Stop" })).toBeTruthy();
  });

  it("offers a retry when the figures cannot be loaded and recovers (guards skeletons forever after a failed first load)", async () => {
    const user = userEvent.setup();
    const state = setup({ all: sorted });
    state.failOverview = true;
    expect(
      await screen.findByRole(
        "heading",
        { name: "I could not load your overview." },
        { timeout: 5000 },
      ),
    ).toBeTruthy();
    state.failOverview = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("people are waiting on you")).toBeTruthy();
  });

  it("refetches the figures at most once per second however many events arrive (guards a refetch per event)", async () => {
    const state = setup({ all: sorted });
    await screen.findByText("people are waiting on you");
    const before = state.asked.length;
    for (let i = 1; i <= 20; i++)
      await state.progress({ accountId: "a1", phase: "classifying", processed: i, total: 100 });
    await new Promise((r) => setTimeout(r, 1300));
    // One immediate refresh and at most one trailing one for 20 events inside ~1 s.
    expect(state.asked.length - before).toBeLessThanOrEqual(2);
    expect(state.asked.length - before).toBeGreaterThanOrEqual(1);
  });

  it("stops listening when the screen is left (guards leaked subscriptions after navigating away)", async () => {
    const state = setup({ all: sorted });
    await screen.findByText("people are waiting on you");
    await waitFor(() => expect(state.emitters.get("a1")?.length).toBeGreaterThan(0));
    cleanup();
    await waitFor(() => expect(state.stopped).toBeGreaterThan(0));
  });

  it("asks for the selected account only and answers with its numbers (guards an Overview that ignores the account switcher)", async () => {
    const state = setup(
      { all: sorted, a2: { ...empty, scanned: 5, toReview: 2, waiting: 2, oldestWaitingDays: 1 } },
      "/overview?account=a2",
    );
    await screen.findByText("people are waiting on you");
    expect(state.asked).toEqual(["a2"]);
    expect(screen.queryByText("Unsubscribe from newsletters")).toBeNull();
    expect(within(document.body).getByText("1 account")).toBeTruthy();
  });

  it("asks to connect only when no account exists (guards the connect prompt on a connected account)", async () => {
    const state = setup({ all: empty }, "/overview", undefined, true);
    expect(await screen.findByRole("heading", { name: "No emails yet" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Connect an account" })).toBeTruthy();
    expect(state.noAccounts).toBe(true);
    expect(screen.queryByText("Catch what matters")).toBeNull();
  });

  it("says it is syncing, with a retry that restarts the scan, for a connected account with no mail (guards 'Connect an account' after a connect)", async () => {
    const state = setup({ all: empty });
    expect(await screen.findByRole("heading", { name: "Syncing your first emails" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Connect an account" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(state.calls).toEqual(["start:a1", "start:a2"]));
  });

  // Guards: a screen without Scan, or a Scan that only starts the first account.
  it("keeps Scan in the dock, and it starts every account", async () => {
    const state = setup({ all: { ...empty, scanned: 40 } });
    const scan = await screen.findByRole("button", { name: "Scan" });
    await waitFor(() => expect((scan as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(scan);
    await waitFor(() => expect(state.calls).toEqual(["start:a1", "start:a2"]));
  });

  // Guards: "0 emails sorted so far" and empty sections while the first scan has read nothing.
  it("shows the first-run state, not zero figures, while the first scan has sorted nothing", async () => {
    const state = setup({ all: empty });
    state.jobs = [{ accountId: "a1", jobId: "j1", status: "running", processed: 0 }];
    expect(await screen.findByRole("heading", { name: "Syncing your first emails" })).toBeTruthy();
    expect(screen.queryByText(/0 emails sorted/)).toBeNull();
    expect(screen.queryByText("Nothing to clean up right now.")).toBeNull();
  });

  // Guards: the same "nothing needs you" sentence repeated by every empty section.
  it("says it once, in Pochi's plan, and drops the empty sections", async () => {
    setup({ all: { ...empty, scanned: 40 } });
    expect(await screen.findAllByText(/Nothing needs you right now/)).toHaveLength(1);
    const main = within(screen.getByRole("main"));
    expect(main.queryByRole("heading", { name: "Needs your attention" })).toBeNull();
    expect(main.queryByRole("heading", { name: "Clean up" })).toBeNull();
  });

  // Guards: "Nothing needs you" while a scan is still running and has found no rows yet.
  it("says it is still checking while a scan runs with no rows", async () => {
    const state = setup({ all: { ...empty, scanned: 40 } });
    state.jobs = [{ accountId: "a1", jobId: "j1", status: "running", processed: 10 }];
    expect(await screen.findByText("Still checking your inbox…")).toBeTruthy();
    expect(screen.queryByText(/^Nothing needs you right now\./)).toBeNull();
  });

  // Guards: Pochi saying something generic instead of the one specific thing to do now.
  it("opens with Pochi's plan: the most urgent finding as a sentence with its button", async () => {
    setup({ all: sorted });
    const plan = (await screen.findByRole("heading", { name: "Pochi’s plan" })).closest("section");
    expect(plan?.textContent).toContain("7 people are waiting for your reply. Start with them.");
    expect(within(plan as HTMLElement).getByRole("button", { name: "See 7 people" })).toBeTruthy();
  });

  // Guards: one reading order (found, can do now, done), stacked in one column.
  it("shows what needs you, then Clean up, then what Pochi did, in one column", async () => {
    setup({ all: sorted });
    expect(await screen.findByRole("heading", { level: 1, name: "Overview" })).toBeTruthy();
    await screen.findByText("people are waiting on you");

    const headings = within(screen.getByRole("main")).getAllByRole("heading", { level: 2 });
    expect(headings.map((heading) => heading.textContent)).toEqual([
      "Pochi’s plan",
      "Needs your attention",
      "Clean up",
      "What I’ve done",
    ]);
    const parent = headings[0]?.closest("section")?.parentElement;
    expect(parent).toBe(headings[1]?.closest("section")?.parentElement);
    expect(parent?.className).toContain("flex-col");
    expect(parent?.className).not.toContain("grid-cols-2");
  });

  // Guards: a Review button that opens another row's list (and a target that could pre-select an email).
  it("opens its own Review list for each recommendation, with no email in the target", async () => {
    const user = userEvent.setup();
    const { router } = setup({
      all: {
        ...sorted,
        cleanable: [
          { category: "promotion", count: 400 },
          { category: "notification", count: 120 },
          { category: "newsletter", count: 300 },
        ],
      },
    });
    await screen.findByText("Move old promotions to Trash");
    const cases = [
      { label: "Move old promotions to Trash", path: "/type/promotion", review: "delete" },
      {
        label: "Archive alert emails",
        path: "/type/notification",
        review: "archive",
      },
      {
        label: "Unsubscribe from newsletters",
        path: "/type/newsletter",
        review: "unsubscribe",
      },
    ];
    for (const { label, path, review } of cases) {
      await user.click(reviewButton(label));
      await waitFor(() => expect(router.state.location.pathname).toBe(path));
      expect(router.state.location.search).toMatchObject({ review });
      expect(JSON.stringify(router.state.location.search)).not.toMatch(/@|message|email/iu);
      await user.click(await screen.findByRole("button", { name: "Back to overview" }));
      await screen.findByText("Move old promotions to Trash");
    }
  });

  // Guards: a protecting signal's Review button opening a delete list that pre-selects that email.
  it("opens a catch-only list for each signal, never a delete list", async () => {
    const user = userEvent.setup();
    const { router } = setup({ all: sorted });
    await screen.findByText("people are waiting on you");
    const cases: readonly (readonly [string, string])[] = [
      ["people are waiting on you", "waiting"],
      ["email mentions a deadline", "deadlines"],
      ["emails from important people", "important"],
    ];
    for (const [label, review] of cases) {
      await user.click(reviewButton(label));
      await waitFor(() => expect(router.state.location.pathname).toBe("/type/personal"));
      expect(router.state.location.search).toMatchObject({ review });
      expect(router.state.location.search).not.toMatchObject({ review: "delete" });
      await user.click(await screen.findByRole("button", { name: "Back to overview" }));
      await screen.findByText("people are waiting on you");
    }
  });

  // Guards: a fabricated GB figure from email counts (no bytes in the contract means no GB).
  it("shows a count, not a GB figure", async () => {
    setup({
      all: {
        ...sorted,
        figures: empty.figures,
        cleanable: [{ category: "promotion", count: 400 }],
      },
    });
    await screen.findByText("Move old promotions to Trash");
    expect(screen.getByText("400")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/\d[\d,.]*\s*GB/u);
  });
});
