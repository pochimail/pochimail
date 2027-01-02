import type { OutputOf } from "#shared/ipc/contract.ts";

type Accounts = OutputOf<"accounts.list">;
type Scans = OutputOf<"scan.status">;
type SyncResult = OutputOf<"sync.now">["results"][number]["result"];

// English only in 1.2.0 (docs/product.md).
const NO_ACCOUNT = "No account is connected. Connect one with: pochi accounts add";

const STORAGE: Record<OutputOf<"app.state">["status"], string> = {
  ready: "Pochimail is ready.",
  starting: "Pochimail is starting.",
  locked: "Pochimail cannot open its storage. Open the app to see why.",
};

const emails = (count: number): string =>
  `${count.toLocaleString("en-US")} ${count === 1 ? "email" : "emails"}`;

const checked = (result: SyncResult): string => {
  switch (result.status) {
    case "completed":
      return result.stored === 0 ? "up to date" : `${emails(result.stored)} new or changed`;
    case "first-scan":
      return "not read yet";
    case "paused":
      return "paused";
    case "rate-limited":
      return "the provider asks to wait";
    case "needs-reauth":
      return "sign in again with pochi accounts reconnect";
    case "offline":
      return "offline";
    case "failed":
      return "the check failed";
  }
};

const reading = (scan: Scans[number]): string => {
  const state = scan.waiting === true ? "waiting to read" : "reading";
  return `${scan.status === "paused" ? "paused" : state}, ${emails(scan.processed)} so far`;
};

const line = (accounts: Accounts, accountId: string, said: string): string =>
  `  ${accounts.find((account) => account.id === accountId)?.displayName ?? accountId}: ${said}`;

export const statusText = (status: {
  app: OutputOf<"app.state">;
  accounts: Accounts;
  scans: Scans;
  sync: OutputOf<"sync.status">;
}): string => {
  const { app, accounts, scans, sync } = status;
  const about = (accountId: string): string => {
    if (app.needsReauth.some((each) => each.accountId === accountId))
      return "sign in again with pochi accounts reconnect";
    const scan = scans.find((each) => each.accountId === accountId);
    if (scan !== undefined) return reading(scan);
    const state = sync.find((each) => each.accountId === accountId);
    if (state?.running) return "checking";
    return state?.last ? checked(state.last.result) : "not checked since Pochimail started";
  };
  return [
    STORAGE[app.status],
    app.demo ? "This is demo data." : undefined,
    app.reconnect ? "Earlier data was set aside: connect your accounts again." : undefined,
    app.sessionSignIn ? "No password manager: sign-ins last until Pochimail quits." : undefined,
    accounts.length === 0 ? NO_ACCOUNT : "Accounts:",
    ...accounts.map((account) => line(accounts, account.id, about(account.id))),
  ]
    .filter((each) => each !== undefined)
    .join("\n");
};

export const checkText = (results: OutputOf<"sync.now">["results"], accounts: Accounts): string => {
  if (results.length === 0) return accounts.length === 0 ? NO_ACCOUNT : "Nothing was checked.";
  return results
    .map((each) => line(accounts, each.accountId, checked(each.result)).trim())
    .join("\n");
};

export const scanText = (scans: Scans, accounts: Accounts): string => {
  if (scans.length === 0) return accounts.length === 0 ? NO_ACCOUNT : "Nothing is being read.";
  return scans.map((scan) => line(accounts, scan.accountId, reading(scan)).trim()).join("\n");
};
