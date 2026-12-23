export interface SenderHasher {
  hash(accountId: string, address: string): string;
}
