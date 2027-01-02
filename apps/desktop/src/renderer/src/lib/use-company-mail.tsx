import { useState } from "react";
import { SenderMailList } from "./sender-mail-list.tsx";

/** The switch from a panel to all of a company's emails, and back. */
export function useCompanyMail(
  domain: string | undefined,
  accountIds: readonly string[],
  backTo: string | undefined = domain,
) {
  const [listing, setListing] = useState(false);
  const list =
    listing && domain !== undefined ? (
      <SenderMailList
        domain={domain}
        accountIds={accountIds}
        backTo={backTo ?? domain}
        onBack={() => setListing(false)}
      />
    ) : null;
  return { list, showAll: () => setListing(true) };
}
