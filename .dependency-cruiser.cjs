/**
 * Architecture boundaries, enforced (ADR 0015, ARCHITECTURE.md).
 * Each rule states the boundary and why it exists. Run: `pnpm arch` (part of `pnpm check`).
 * Paths are resolved paths, so `@pochimail/x/...` imports land on `packages/x/src/...`.
 */

/** Files that never ship: tests, e2e specs, stories, benches, test support. They may reach into testing. */
const NOT_SHIPPED = "\\.(test|stories|bench|arch\\.test|e2e)\\.tsx?$|/test-support/|/bench/";

/**
 * Production files allowed to import @pochimail/testing. Each one is compiled out of release
 * builds at build time. Adding a path here needs a reason in the PR; the list should shrink, not grow.
 */
const DEV_ONLY_ENTRIES = [
  "^apps/desktop/src/worker/(fixture-adapters|demo-documents|demo-mailboxes)\\.ts$",
  "^apps/desktop/src/model-host/fixture-engine\\.ts$",
  "^apps/sandbox/src/", // the sandbox is dev-only and never shipped (ADR 0029)
].join("|");

/** Package kinds (ADR 0015, AGENTS.md "Packages"). */
const DOMAINS = "accounts|mailbox|classification|cleanup|actions|documents";
const ADAPTERS = "db|net|gmail|graph|imap|ai";

/** db's folders: one per domain, plus jobs and read-models. They share only `shared/` (SQL helpers). */
const DB_FOLDERS =
  "accounts|actions|classification|cleanup|documents|jobs|mailbox|read-models|settings";

/** The worker's feature folders. `common/` holds what two features share; `runtime/` and the root files compose them. */
const WORKER_FEATURES =
  "accounts|activity|cleanup|documents|environment|learning|models|notifications|review|scan|settings|signals|sync";

module.exports = {
  forbidden: [
    {
      name: "kernel-is-base",
      severity: "error",
      comment:
        "kernel holds the few types every domain shares; it imports nothing of ours (ADR 0015).",
      from: { path: "^packages/kernel/src/" },
      to: { path: "^(packages|apps)/", pathNot: "^packages/kernel/src/" },
    },
    {
      name: "domains-are-independent",
      severity: "error",
      comment:
        "A domain package imports only kernel and its own files. Domains share ids and events, never types; they meet only in workflows (ADR 0015).",
      from: { path: `^packages/(${DOMAINS})/src/` },
      to: { path: "^(packages|apps)/", pathNot: ["^packages/$1/src/", "^packages/kernel/src/"] },
    },
    {
      name: "workflows-only-orchestrate",
      severity: "error",
      comment:
        "workflows turns events into commands across domains and assembles the scan as pipeline jobs (the job runner, retry policy and outbox types it is built from). It never touches adapters, ui or apps; the direction is workflows uses pipeline, never the reverse (pipeline-knows-no-domain).",
      from: { path: "^packages/workflows/src/", pathNot: NOT_SHIPPED },
      to: { path: `^apps/|^packages/(${ADAPTERS}|ui|testing)/` },
    },
    {
      name: "adapters-are-independent",
      severity: "error",
      comment:
        "An adapter implements domain ports. It never imports another adapter (gmail, graph and imap may use net), workflows, ui or apps. Pipeline is covered by adapters-use-only-pipeline-ports.",
      from: { path: `^packages/(${ADAPTERS})/src/`, pathNot: NOT_SHIPPED },
      to: {
        path: `^apps/|^packages/(${ADAPTERS}|workflows|ui|testing)/`,
        pathNot: ["^packages/$1/src/", "^packages/net/src/"],
      },
    },
    {
      name: "adapters-use-only-pipeline-ports",
      severity: "error",
      comment:
        "Only db (the JobQueue and OutboxStore ports it implements and the outbox-backed event sink: job-queue.ts, outbox.ts, outbox-event-sink.ts) and net (the pure retry backoff: retry.ts) may import pipeline, and only those files. No adapter runs pipeline code.",
      from: {
        path: `^packages/(${ADAPTERS})/src/`,
        pathNot: [NOT_SHIPPED, "^packages/(db|net)/src/"],
      },
      to: { path: "^packages/pipeline/src/" },
    },
    {
      name: "net-uses-only-pipeline-backoff",
      severity: "error",
      comment: "net shares pipeline's pure retry backoff (retry.ts) and nothing else of pipeline.",
      from: { path: "^packages/net/src/", pathNot: NOT_SHIPPED },
      to: { path: "^packages/pipeline/src/", pathNot: "^packages/pipeline/src/retry\\.ts$" },
    },
    {
      name: "db-uses-only-pipeline-ports",
      severity: "error",
      comment:
        "db implements pipeline's JobQueue and OutboxStore ports, builds its transaction's event sink over the outbox, and uses nothing else of pipeline.",
      from: { path: "^packages/db/src/", pathNot: NOT_SHIPPED },
      to: {
        path: "^packages/pipeline/src/",
        pathNot: "^packages/pipeline/src/(job-queue|outbox|outbox-event-sink)\\.ts$",
      },
    },
    {
      name: "net-imports-no-domain",
      severity: "error",
      comment:
        "net defines the ports it needs (oauth/ports.ts) and the caller implements them, so it imports no domain package.",
      from: { path: "^packages/net/src/", pathNot: NOT_SHIPPED },
      to: { path: `^packages/(${DOMAINS})/` },
    },
    {
      name: "db-folders-are-independent",
      severity: "error",
      comment:
        "A db folder holds one domain's repositories (or the job queue, or the read models). It never imports another folder; SQL used by several lives in shared/.",
      from: { path: `^packages/db/src/(${DB_FOLDERS})/`, pathNot: NOT_SHIPPED },
      to: { path: `^packages/db/src/(${DB_FOLDERS})/`, pathNot: "^packages/db/src/$1/" },
    },
    {
      name: "db-folders-do-not-compose",
      severity: "error",
      comment:
        "The db root files (open-storage, unit of work, repositories) compose the folders. A folder never imports them; what it shares with the root lives in shared/.",
      from: { path: `^packages/db/src/(${DB_FOLDERS}|shared)/`, pathNot: NOT_SHIPPED },
      to: { path: "^packages/db/src/[^/]+\\.ts$" },
    },
    {
      name: "db-shared-is-a-leaf",
      severity: "error",
      comment: "db/shared is the SQL every folder uses; it imports none of them.",
      from: { path: "^packages/db/src/shared/", pathNot: NOT_SHIPPED },
      to: { path: `^packages/db/src/(${DB_FOLDERS})/` },
    },
    {
      name: "only-mail-adapters-use-net",
      severity: "error",
      comment:
        "net is the network exit for mail providers; other packages have no reason to call the network. testing is test support (never shipped) and hosts the net contract suites.",
      from: { path: "^packages/(?!gmail/|graph/|imap/|net/|providers/|testing/)[^/]+/src/" },
      to: { path: "^packages/net/src/" },
    },
    {
      name: "providers-are-data",
      severity: "error",
      comment:
        "providers is read by every app, clients included: it imports only net's sign-in configuration (ADR 0029).",
      from: { path: "^packages/providers/src/", pathNot: NOT_SHIPPED },
      to: {
        path: "^(packages|apps)/",
        pathNot: ["^packages/providers/src/", "^packages/net/src/oauth/providers\\.ts$"],
      },
    },
    {
      name: "mail-adapters-behind-registration",
      severity: "error",
      comment:
        "Only a provider's registration builds its adapter; everything else uses the ports, so every provider gets the same features (ADR 0027).",
      from: {
        path: "^(packages|apps)/",
        pathNot: [
          NOT_SHIPPED,
          "^packages/(gmail|graph|imap|testing)/",
          "^apps/desktop/src/providers/",
        ],
      },
      to: { path: "^packages/(gmail|graph|imap)/" },
    },
    {
      name: "measure-is-never-bundled",
      severity: "error",
      comment:
        "providers/measure is a script run by hand against real accounts. Nothing imports it, so no build can include it.",
      from: { path: "^(packages|apps)/", pathNot: ["^apps/desktop/src/providers/measure/"] },
      to: { path: "^apps/desktop/src/providers/measure/" },
    },
    {
      name: "provider-adapters-only-in-worker",
      severity: "error",
      comment:
        "A registration's declaration is data every process may read; its adapter wiring runs in the worker only.",
      from: { path: "^apps/desktop/(packaging/|src/(main|preload|renderer|shared)/)" },
      to: {
        path: "^apps/desktop/src/providers/(adapters|oauth-wiring|browser-sign-in|per-account|[^/]+/(adapter|address|sign-in))\\.ts$",
      },
    },
    {
      name: "providers-never-import-worker",
      severity: "error",
      comment:
        "The worker builds the providers, never the reverse, so it can move to a shared package (ADR 0029).",
      from: { path: "^apps/desktop/src/providers/", pathNot: NOT_SHIPPED },
      to: { path: "^apps/desktop/src/worker/" },
    },
    {
      name: "pipeline-knows-no-domain",
      severity: "error",
      comment: "pipeline runs the handlers it is given; it imports only kernel and logger.",
      from: { path: "^packages/pipeline/src/" },
      to: { path: "^(packages|apps)/", pathNot: ["^packages/(pipeline|kernel|logger)/src/"] },
    },
    {
      name: "domain-testing-only-in-tests",
      severity: "error",
      comment:
        "A domain's in-memory adapters and contract suites (src/testing) are for tests, the testing package and dev-only entries; never shipped code.",
      from: {
        path: "^(packages|apps)/",
        pathNot: [
          NOT_SHIPPED,
          "^packages/testing/",
          `^packages/(${DOMAINS})/src/testing/`,
          DEV_ONLY_ENTRIES,
        ],
      },
      to: { path: `^packages/(${DOMAINS})/src/testing/` },
    },
    {
      name: "no-circular",
      severity: "error",
      comment:
        "A cycle means two modules are one responsibility split badly. Extract the shared part.",
      from: {},
      to: { circular: true },
    },
    {
      name: "domains-npm-allowlist",
      severity: "error",
      comment:
        "A domain may only use zod from npm. Anything else is an adapter concern and belongs behind a port. Tests and src/testing (contract suites) may use test tooling.",
      from: {
        path: `^packages/(${DOMAINS})/src/`,
        pathNot: [NOT_SHIPPED, `^packages/(${DOMAINS})/src/testing/`],
      },
      to: {
        dependencyTypes: ["npm", "npm-dev", "npm-peer", "npm-optional"],
        pathNot: "node_modules/zod/",
      },
    },
    {
      name: "logger-depends-only-on-kernel",
      severity: "error",
      comment:
        "The logger and its redaction are privacy-critical and used by every process; they depend only on kernel (its error codes and id shape) so they can be tested exhaustively on their own (ADR 0015).",
      from: { path: "^packages/logger/src/" },
      to: { path: "^(packages|apps)/", pathNot: "^packages/(logger|kernel)/src/" },
    },
    {
      name: "ui-is-presentational",
      severity: "error",
      comment:
        "packages/ui renders props. It knows nothing about the domain, IPC or adapters, so every component works in Storybook with plain data.",
      from: { path: "^packages/ui/src/" },
      to: { path: "^(packages|apps)/", pathNot: "^packages/ui/src/" },
    },
    {
      name: "illustrations-draw-only",
      severity: "error",
      comment:
        "Illustrations import only lib/, React and the token values in tokens.json (baked into stills); components import illustrations, never the reverse (ADR 0024).",
      from: { path: "^packages/ui/src/illustrations/", pathNot: NOT_SHIPPED },
      to: {
        pathNot: [
          "^packages/ui/src/(illustrations|lib)/",
          "^packages/ui/src/styles/tokens\\.json$",
          "node_modules/(react|@types/react)/",
        ],
      },
    },
    {
      name: "testing-only-in-tests",
      severity: "error",
      comment:
        "Fixtures and contracts are for tests and developers only and must not reach release builds. Shipped code that needs a fixture goes through one listed dev-only entry.",
      from: {
        path: "^(packages|apps)/",
        pathNot: [NOT_SHIPPED, "^packages/testing/", DEV_ONLY_ENTRIES],
      },
      to: { path: "^packages/testing/" },
    },
    {
      name: "contracts-live-in-testing",
      severity: "error",
      comment:
        "A reusable contract suite is test code: it belongs in packages/testing, not in the adapter's shipped source.",
      from: {
        path: "^packages/(?!testing/)[^/]+/src/.*-contract\\.ts$",
        // ADR 0015: a domain's own contract suites live in its src/testing/.
        pathNot: `^packages/(${DOMAINS})/src/testing/`,
      },
      to: { path: "node_modules/vitest/" },
    },
    {
      name: "packages-never-import-apps",
      severity: "error",
      comment: "Apps compose packages. A package importing an app inverts the dependency graph.",
      from: { path: "^packages/" },
      to: { path: "^apps/" },
    },
    {
      name: "renderer-is-isolated",
      severity: "error",
      comment:
        "The renderer is a sandboxed web page. It reaches main, worker and model host only through the typed IPC contract in shared/ (ADR 0002).",
      from: { path: "^apps/desktop/src/renderer/", pathNot: NOT_SHIPPED },
      to: { path: "^apps/desktop/src/(main|worker|model-host|preload)/" },
    },
    {
      name: "main-does-not-render",
      severity: "error",
      comment: "Main owns windows, OS calls and secrets. It never imports renderer or worker code.",
      from: { path: "^apps/desktop/src/main/", pathNot: NOT_SHIPPED },
      to: { path: "^apps/desktop/src/(renderer|worker|model-host)/" },
    },
    {
      name: "worker-does-not-probe-hardware",
      severity: "error",
      comment:
        "The GPU probe and the CPU benchmark run in the model host only: a driver crash or hang must not reach the worker (ADR 0002, 0019).",
      from: { path: "^apps/desktop/src/worker/", pathNot: NOT_SHIPPED },
      to: {
        path: "^(packages/ai/src/(gpu-probe|cpu-benchmark)\\.ts|apps/desktop/src/model-host/hardware\\.ts)$",
      },
    },
    {
      name: "preload-is-tiny",
      severity: "error",
      comment:
        "The preload bridge may only use shared/ contracts: every import widens the attack surface.",
      from: { path: "^apps/desktop/src/preload/" },
      to: { path: "^apps/desktop/src/(?!shared/|preload/)" },
    },
    {
      name: "cli-is-a-client",
      severity: "error",
      comment: "The command line reaches the app only through its socket and shared/ (ADR 0028).",
      from: { path: "^apps/desktop/src/cli/", pathNot: NOT_SHIPPED },
      to: { path: "^apps/desktop/src/(main|renderer|worker|model-host|preload)/" },
    },
    {
      name: "shared-is-leaf",
      severity: "error",
      comment: "shared/ holds contracts used by every process; it imports none of them.",
      from: { path: "^apps/desktop/src/shared/" },
      to: { path: "^apps/desktop/src/(cli|main|renderer|worker|model-host|preload)/" },
    },
    {
      name: "worker-features-are-independent",
      severity: "error",
      comment:
        "A worker feature folder never imports another feature. What two features share moves to worker/common/; app.ts and runtime/ compose features.",
      from: {
        path: `^apps/desktop/src/worker/(${WORKER_FEATURES}|common)/`,
        pathNot: NOT_SHIPPED,
      },
      to: {
        path: `^apps/desktop/src/worker/(${WORKER_FEATURES})/`,
        pathNot: "^apps/desktop/src/worker/$1/",
      },
    },
    {
      name: "worker-features-do-not-compose",
      severity: "error",
      comment: "Composition runs one way: app.ts and runtime/ import features, never the reverse.",
      from: {
        path: `^apps/desktop/src/worker/(${WORKER_FEATURES}|common)/`,
        pathNot: NOT_SHIPPED,
      },
      to: { path: "^apps/desktop/src/worker/(runtime/|[^/]+\\.ts$)" },
    },
    {
      name: "ci-is-tooling-only",
      severity: "error",
      comment:
        "packages/ci holds repository checks. Nothing in apps or in another package imports it.",
      from: { path: "^(apps/|packages/(?!ci/))" },
      to: { path: "^packages/ci/" },
    },
    {
      name: "features-are-independent",
      severity: "error",
      comment:
        "A feature folder never imports another feature. Shared pieces move to renderer lib/ or to packages/ui; routes compose features.",
      // dev-gallery is the one exception: it renders the other features' stories (M4-18, dev builds only).
      from: {
        path: "^apps/desktop/src/renderer/src/features/([^/]+)/",
        pathNot: [NOT_SHIPPED, "^apps/desktop/src/renderer/src/features/dev-gallery/"],
      },
      to: {
        path: "^apps/desktop/src/renderer/src/features/",
        pathNot: "^apps/desktop/src/renderer/src/features/$1/",
      },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: { path: "(^|/)(node_modules|dist|out|out-e2e|build|coverage|storybook-static)/" },
    // TypeScript 7.0 lacks the compiler API dependency-cruiser uses; SWC parses TS/TSX without it.
    parser: "swc",
    tsPreCompilationDeps: true,
    combinedDependencies: true,
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "types", "default"],
      extensions: [".ts", ".tsx", ".js"],
    },
  },
};
