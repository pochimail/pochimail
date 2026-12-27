const ACCOUNT_LOCAL_PARTS = new Set("account accounts security verification verify".split(" "));

export function isAccountMail(address: string): boolean {
  return ACCOUNT_LOCAL_PARTS.has(address.slice(0, address.lastIndexOf("@")).toLowerCase());
}
