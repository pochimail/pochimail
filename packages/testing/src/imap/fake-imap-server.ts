import { createServer, type TLSSocket } from "node:tls";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import { createTestCertificate } from "./fake-imap-certificate.ts";
import { createFakeImapFaults, type Fault } from "./fake-imap-faults.ts";
import {
  append,
  datedSearch,
  expunge,
  type FakeImapFolder,
  inSet,
  newFolder,
  store,
  transfer,
  words,
} from "./fake-imap-mailbox.ts";
import { type FakeImapFile, type FakeImapMessage, fetchReply } from "./fake-imap-replies.ts";

export const FAKE_IMAP_USER = "owner@example.com";
export const FAKE_IMAP_PASSWORD = "app-password";
export const FAKE_IMAP_TOKEN = "access-2";

export interface FakeImapOptions {
  /** The address that signs in; `FAKE_IMAP_USER` unless given. */
  readonly user?: string;
  readonly condstore?: boolean;
  readonly keywords?: boolean;
  readonly move?: boolean;
  readonly uidplus?: boolean;
  /** Folders besides INBOX, with their special use; a Trash alone by default. */
  readonly folders?: Readonly<Record<string, string | undefined>>;
}

const certificate = createTestCertificate();

/** A scripted IMAP server over TLS on 127.0.0.1. Folders are separated by `/`. */
export async function startFakeImapServer(options: FakeImapOptions = {}) {
  const condstore = options.condstore ?? true;
  const capabilities = [
    "IMAP4rev1 AUTH=PLAIN AUTH=XOAUTH2 SPECIAL-USE",
    ...(condstore ? ["CONDSTORE ENABLE"] : []),
    ...((options.move ?? true) ? ["MOVE"] : []),
    ...((options.uidplus ?? true) ? ["UIDPLUS"] : []),
  ].join(" ");
  let uidValidity = 1;
  let modseq = 1;
  const inbox = newFolder();
  const folders = new Map<string, FakeImapFolder>([["INBOX", inbox]]);
  for (const [name, use] of Object.entries(options.folders ?? { Trash: "\\Trash" }))
    folders.set(name, newFolder(use));
  const faults = createFakeImapFaults(
    options.user ?? FAKE_IMAP_USER,
    FAKE_IMAP_PASSWORD,
    FAKE_IMAP_TOKEN,
  );
  let disabled = false;
  const commands: string[] = [];
  const sockets = new Set<TLSSocket>();

  const permanent = `\\Seen \\Deleted${options.keywords === false ? "" : " \\*"}`;
  const select = (tag: string, folder: FakeImapFolder) => [
    `* ${folder.messages.length} EXISTS`,
    `* OK [UIDVALIDITY ${uidValidity}] ok`,
    `* OK [UIDNEXT ${folder.uidNext}] ok`,
    condstore ? `* OK [HIGHESTMODSEQ ${modseq}] ok` : "* OK [NOMODSEQ] ok",
    `* OK [PERMANENTFLAGS (${permanent})] ok`,
    `${tag} OK [READ-WRITE] done`,
  ];

  const search = (folder: FakeImapFolder, asked: string): number[] => {
    const { dated, criteria } = datedSearch(asked);
    const [key, value = ""] = criteria.split(" ");
    const subjects = [...criteria.matchAll(/SUBJECT "?([^\s")]+)/g)].map((m) => m[1] ?? "");
    const sender = /FROM "?([^\s")]+)/.exec(criteria)?.[1];
    return folder.messages
      .filter((m) => dated(m.source.receivedAt))
      .filter((m) => {
        if (sender !== undefined) return m.source.from.toLowerCase().includes(sender);
        if (criteria === "UNSEEN") return !m.flags.has("\\Seen");
        if (subjects.length > 0)
          return subjects.some((word) => m.source.subject.toLowerCase().includes(word));
        if (criteria.includes("FLAGGED"))
          return m.flags.has("\\Flagged") || m.flags.has("$Important");
        if (key === "UID") return inSet(value, folder.uidNext - 1)(m.uid);
        return key === "MODSEQ" ? m.modseq >= Number(value) : true;
      })
      .map((m) => m.uid);
  };

  const serve = (socket: TLSSocket) => {
    let buffered = "";
    let login: { tag: string; mechanism: string } | undefined;
    let open = inbox;
    const send = (...lines: string[]) => socket.write(`${lines.join("\r\n")}\r\n`);
    const handle = (line: string) => {
      if (login) {
        const { tag, mechanism } = login;
        login = undefined;
        if (disabled) return send(`${tag} NO [ALERT] IMAP access is turned off`);
        if (faults.signsIn(mechanism, line)) return send(`${tag} OK done`);
        return send(`${tag} NO [AUTHENTICATIONFAILED] wrong credentials`);
      }
      const [, tag = "", uid, name = "", rest = ""] = /^(\S+) (UID )?(\S+) ?(.*)$/.exec(line) ?? [];
      const command = name.toUpperCase();
      commands.push(`${uid ?? ""}${command} ${command === "AUTHENTICATE" ? "" : rest}`.trim());
      const fault = faults.next(command);
      if (fault && fault !== "lose-reply") {
        if (fault === "hang") return;
        if (fault === "drop") return socket.destroy();
        if (fault === "refuse") return send(`${tag} NO refused`);
        if (fault === "unavailable") return send(`${tag} NO [UNAVAILABLE] try later`);
        if (fault === "server-bug") return send(`${tag} NO [SERVERBUG] failed`);
        return send(`${tag} BAD Request is throttled. Suggested Backoff Time: 20 milliseconds`);
      }
      switch (command) {
        case "CAPABILITY":
          return send(`* CAPABILITY ${capabilities}`, `${tag} OK done`);
        case "AUTHENTICATE":
          login = { tag, mechanism: rest.split(" ")[0] ?? "" };
          return send("+ ");
        case "LIST": {
          // An empty pattern asks for the separator alone.
          if (words(rest)[1] === "") return send('* LIST (\\Noselect) "/" ""', `${tag} OK done`);
          const listed = [...folders].map(
            ([path, { use }]) => `* LIST (${use ?? ""}) "/" "${path}"`,
          );
          return send(...listed, `${tag} OK done`);
        }
        case "STATUS": {
          const [path = ""] = words(rest);
          const folder = folders.get(path);
          if (!folder) return send(`${tag} NO no such folder`);
          const unseen = folder.messages.filter((m) => !m.flags.has("\\Seen")).length;
          const counts = [
            `MESSAGES ${folder.messages.length} UIDNEXT ${folder.uidNext}`,
            `UIDVALIDITY ${uidValidity} UNSEEN ${unseen}`,
            ...(condstore ? [`HIGHESTMODSEQ ${modseq}`] : []),
          ].join(" ");
          return send(`* STATUS "${path}" (${counts})`, `${tag} OK done`);
        }
        case "CREATE": {
          const [path = ""] = words(rest);
          if (folders.has(path)) return send(`${tag} NO [ALREADYEXISTS] exists`);
          folders.set(path, newFolder());
          return send(`${tag} OK done`);
        }
        case "SELECT":
        case "EXAMINE": {
          const folder = folders.get(words(rest)[0] ?? "");
          if (!folder) return send(`${tag} NO no such folder`);
          open = folder;
          return send(...select(tag, open));
        }
        case "SEARCH":
          return send(`* SEARCH ${search(open, rest).join(" ")}`.trim(), `${tag} OK done`);
        case "FETCH": {
          const [set = "", ...items] = rest.split(" ");
          const no = faults.refusal(open.messages, set, items.join(" "));
          if (no) return send(`${tag} ${no}`);
          const highest = uid ? open.uidNext - 1 : open.messages.length;
          const wanted = inSet(set, highest);
          const found = open.messages.flatMap((m, i) =>
            wanted(uid ? m.uid : i + 1) ? [fetchReply(m, i + 1, items.join(" "))] : [],
          );
          return send(...found, `${tag} OK done`);
        }
        case "COPY":
        case "MOVE": {
          const [set = "", path = ""] = words(rest);
          const lines = transfer(open, set, folders.get(path), command === "MOVE", uidValidity);
          if (!lines) return send(`${tag} NO [TRYCREATE] no such folder`);
          if (fault === "lose-reply") return socket.destroy();
          return send(...lines.untagged, `${tag} OK ${lines.copied}done`);
        }
        case "STORE": {
          const [, set = "", operation = "", flags = ""] =
            /^(\S+) (\S+) \((.*)\)$/.exec(rest) ?? [];
          store(open, set, operation, words(flags));
          modseq += 1;
          return send(`${tag} OK done`);
        }
        case "EXPUNGE":
          return send(...expunge(open, rest), `${tag} OK done`);
        case "LOGOUT":
          send("* BYE", `${tag} OK done`);
          return socket.end();
        default:
          return send(`${tag} OK done`);
      }
    };
    sockets.add(socket);
    socket.on("close", () => {
      sockets.delete(socket);
    });
    socket.on("error", () => socket.destroy());
    socket.on("data", (chunk) => {
      buffered += chunk.toString("utf8");
      const lines = buffered.split("\r\n");
      buffered = lines.pop() ?? "";
      for (const line of lines) handle(line);
    });
    send(`* OK [CAPABILITY ${capabilities}] ready`);
  };

  const server = createServer(certificate, serve);
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  server.unref();
  const bound = server.address();

  return {
    endpoint: {
      host: "127.0.0.1",
      port: typeof bound === "object" && bound ? bound.port : 0,
      ca: certificate.cert,
    },
    commands,
    /** Cuts every connection; the server stays up. */
    disconnect() {
      for (const socket of sockets) socket.destroy();
    },
    add(
      source: IncomingMessage,
      body: Pick<FakeImapMessage, "text" | "html" | "fromName" | "structure"> = { text: "Hello" },
      path = "INBOX",
    ) {
      modseq += 1;
      const flags = new Set(source.opened ? ["\\Seen"] : []);
      const folder = folders.get(path);
      if (!folder) throw new Error(`No folder ${path}`);
      append(folder, { uid: 0, modseq, flags, source, ...body });
    },
    /** Attaches a file to an INBOX message, by the id it was added with. */
    attach(id: string, file: FakeImapFile) {
      inbox.messages = inbox.messages.map((m) =>
        m.source.id === id ? { ...m, files: [...(m.files ?? []), file] } : m,
      );
    },
    /** The mail a folder holds, by the id it was added with. */
    folder: (path: string) =>
      folders.get(path)?.messages.map((m) => ({ id: m.source.id, flags: [...m.flags].sort() })),
    /** Every message on the server, wherever it is. */
    total: () => [...folders.values()].reduce((sum, folder) => sum + folder.messages.length, 0),
    star(id: string, flag: "\\Flagged" | "$Important" = "\\Flagged") {
      modseq += 1;
      for (const m of inbox.messages)
        if (m.source.id === id) {
          m.flags.add(flag);
          m.modseq = modseq;
        }
    },
    markSeen(id: string) {
      modseq += 1;
      for (const m of inbox.messages)
        if (m.source.id === id) {
          m.flags.add("\\Seen");
          m.modseq = modseq;
        }
    },
    /** Another client files a message elsewhere. */
    file(id: string, path: string) {
      modseq += 1;
      for (const [name, folder] of folders) {
        const uids = folder.messages.filter((m) => m.source.id === id).map((m) => m.uid);
        if (name === path || uids.length === 0) continue;
        if (!transfer(folder, uids.join(","), folders.get(path), true, uidValidity))
          throw new Error(`No folder ${path}`);
      }
    },
    /** Another client deletes a message for good. */
    remove(id: string) {
      for (const folder of folders.values())
        folder.messages = folder.messages.filter((m) => m.source.id !== id);
    },
    /** What a server does when it rebuilds a mailbox: same mail, new validity and UIDs. */
    renumber(from = 100) {
      uidValidity += 1;
      inbox.uidNext = from;
      inbox.messages = inbox.messages.map((m) => ({ ...m, uid: inbox.uidNext++ }));
    },
    /** `after` lets that many of the same command through first. */
    failNext(
      command: "AUTHENTICATE" | "SEARCH" | "SELECT" | "EXAMINE" | "FETCH" | "MOVE" | "STORE",
      fault: Fault,
      after = 0,
    ) {
      faults.add(command, fault, after);
    },
    refuseMessage: faults.refuseMessage,
    forgive: faults.forgive,
    changePassword: faults.changePassword,
    /** As a provider does when IMAP is switched off. The reply's words are assumed, not documented. */
    disableImap() {
      disabled = true;
    },
    close() {
      for (const socket of sockets) socket.destroy();
      server.close();
    },
  };
}
