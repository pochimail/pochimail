import { EMAIL_TYPES, type EmailType } from "@pochimail/classification/model/email-type";
import type { RpcClient } from "#shared/ipc/client.ts";
import { Stop } from "./command.ts";
import { everyPage } from "./reading.ts";

export const emailTypeNamed = (name: string): EmailType => {
  const type = EMAIL_TYPES.find((each) => each === name);
  if (type === undefined)
    throw new Stop("usage", `No such type. One of: ${EMAIL_TYPES.join(", ")}`);
  return type;
};

export const senderRows = async (
  client: RpcClient,
  query: { accountIds: string[]; type: EmailType; domain?: string },
  all: boolean,
) => {
  const pages = await everyPage(
    (cursor) =>
      client.call("review.senders", { ...query, ...(cursor === undefined ? {} : { cursor }) }),
    all,
  );
  return { total: pages[0]?.total ?? 0, items: pages.flatMap((page) => page.items) };
};

/** A company's senders of one type; none is a mistake worth saying. */
export const domainRows = async (
  client: RpcClient,
  accountIds: string[],
  type: EmailType,
  domain: string,
) => {
  const { items } = await senderRows(client, { accountIds, type, domain }, true);
  if (items.length === 0)
    throw new Stop("usage", `No ${type} email from this domain. See: pochi senders ${type}`);
  return items;
};
