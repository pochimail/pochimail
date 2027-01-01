import { StorageError } from "@pochimail/kernel/errors";
import { err, ok, type Result } from "@pochimail/kernel/result";
import type { Database } from "better-sqlite3-multiple-ciphers";
import coreSql from "./migrations/0001_core.sql?raw";
import mailSql from "./migrations/0002_mail_repositories.sql?raw";
import scopesSql from "./migrations/0003_account_granted_scopes.sql?raw";
import sizeSql from "./migrations/0004_message_size.sql?raw";
import figuresSql from "./migrations/0005_overview_figures.sql?raw";
import reportsSql from "./migrations/0006_reports_only.sql?raw";
import settingsSql from "./migrations/0007_settings.sql?raw";
import typesSql from "./migrations/0008_email_types.sql?raw";
import documentsSql from "./migrations/0009_saved_documents.sql?raw";
import learnedSql from "./migrations/0010_learned_rules.sql?raw";
import senderIndexesSql from "./migrations/0011_sender_indexes.sql?raw";
import senderDomainsSql from "./migrations/0012_sender_domains.sql?raw";
import attachmentsSql from "./migrations/0013_attachments.sql?raw";
import trashedSql from "./migrations/0014_message_trashed.sql?raw";
import documentKindSql from "./migrations/0015_attachment_document_kind.sql?raw";
import hiddenSql from "./migrations/0016_attachment_hidden.sql?raw";
import oneClickSql from "./migrations/0017_one_click_unsubscribe.sql?raw";
import unsentSql from "./migrations/0018_unsent_action.sql?raw";
import japaneseDomainsSql from "./migrations/0019_japanese_sender_domains.sql?raw";
import accountMailSql from "./migrations/0020_sender_account_mail.sql?raw";
import serviceChoiceSql from "./migrations/0021_service_choice.sql?raw";
import serviceStatusSql from "./migrations/0022_service_status.sql?raw";
import accountEventSql from "./migrations/0023_message_account_event.sql?raw";
import connectionsSql from "./migrations/0024_connections.sql?raw";
import flaggedSql from "./migrations/0025_message_flagged.sql?raw";
import senderVipSql from "./migrations/0026_drop_sender_vip.sql?raw";
import outOfInboxSql from "./migrations/0027_message_out_of_inbox.sql?raw";
import unreadableSql from "./migrations/0028_message_unreadable.sql?raw";

export interface Migration {
  readonly version: number;
  readonly sql: string;
  readonly scrub?: true;
}

export const MIGRATIONS: readonly Migration[] = [
  { version: 1, sql: coreSql },
  { version: 2, sql: mailSql },
  { version: 3, sql: scopesSql },
  { version: 4, sql: sizeSql },
  { version: 5, sql: figuresSql },
  { version: 6, sql: reportsSql, scrub: true },
  { version: 7, sql: settingsSql },
  { version: 8, sql: typesSql },
  { version: 9, sql: documentsSql },
  { version: 10, sql: learnedSql },
  { version: 11, sql: senderIndexesSql },
  { version: 12, sql: senderDomainsSql },
  { version: 13, sql: attachmentsSql },
  { version: 14, sql: trashedSql },
  { version: 15, sql: documentKindSql },
  { version: 16, sql: hiddenSql },
  { version: 17, sql: oneClickSql },
  { version: 18, sql: unsentSql },
  { version: 19, sql: japaneseDomainsSql },
  { version: 20, sql: accountMailSql },
  { version: 21, sql: serviceChoiceSql },
  { version: 22, sql: serviceStatusSql },
  { version: 23, sql: accountEventSql },
  { version: 24, sql: connectionsSql },
  { version: 25, sql: flaggedSql },
  { version: 26, sql: senderVipSql },
  { version: 27, sql: outOfInboxSql },
  { version: 28, sql: unreadableSql },
];

export function migrate(
  db: Database,
  migrations: readonly Migration[] = MIGRATIONS,
): Result<{ from: number; to: number }, StorageError> {
  const latest = migrations.at(-1)?.version ?? 0;
  let from: number;
  try {
    from = Number(db.pragma("user_version", { simple: true }));
    if (from > latest) {
      return err(
        new StorageError(`Database version ${from} is newer than this app supports (${latest})`),
      );
    }
    for (const m of migrations.filter((x) => x.version > from)) {
      db.transaction(() => {
        db.exec(m.sql);
        db.pragma(`user_version = ${m.version}`);
      })();
    }
  } catch (cause) {
    return err(new StorageError("Database migration failed", { cause }));
  }
  try {
    scrubFreedData(db, migrations, from);
  } catch (cause) {
    return err(new StorageError("Database cleanup after migration failed", { cause }));
  }
  return ok({ from, to: latest });
}

function scrubFreedData(db: Database, migrations: readonly Migration[], from: number): void {
  const target = migrations.filter((m) => m.scrub).at(-1)?.version ?? 0;
  if (target === 0 || Number(db.pragma("application_id", { simple: true })) >= target) return;
  if (from > 0) {
    db.exec("VACUUM");
    const [checkpoint] = db.pragma("wal_checkpoint(TRUNCATE)") as { busy: number }[];
    if (checkpoint?.busy) throw new Error("The WAL could not be truncated");
  }
  db.pragma(`application_id = ${target}`);
}
