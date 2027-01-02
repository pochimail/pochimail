import gmail from "@pochimail/ui/assets/providers/gmail.svg";
import icloud from "@pochimail/ui/assets/providers/icloud-mail.png";
import outlook from "@pochimail/ui/assets/providers/outlook.svg";
import yahoo from "@pochimail/ui/assets/providers/yahoo-mail.png";
import { Icon } from "@pochimail/ui/components/icon";
import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";
import { t } from "./i18n.ts";

/* A mailbox without a logo wears the envelope. */
const NAMED = [
  ["Gmail", gmail],
  ["Outlook.com", outlook],
  ["iCloud Mail", icloud],
  ["Yahoo Mail", yahoo],
] as const;

export function Providers({ locale }: { readonly locale: UserLocale }) {
  const boxes = [...NAMED, [t(locale, "home.providers.other"), undefined] as const];
  return (
    <ul className="providers" aria-label={t(locale, "home.providers")}>
      {boxes.map(([name, logo]) => (
        <li key={name}>
          {logo === undefined ? (
            <Icon name="mail" />
          ) : (
            <img src={logo} alt="" width="16" height="16" />
          )}
          {name}
        </li>
      ))}
    </ul>
  );
}
