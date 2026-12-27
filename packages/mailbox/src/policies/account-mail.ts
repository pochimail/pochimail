const ACCOUNT_LOCAL_PARTS = new Set("account accounts security verification verify".split(" "));

export function isAccountMail(address: string): boolean {
  const at = address.lastIndexOf("@");
  return at > 0 && ACCOUNT_LOCAL_PARTS.has(address.slice(0, at).toLowerCase());
}
