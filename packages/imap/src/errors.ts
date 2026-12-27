import { ProviderFailed } from "@pochimail/kernel/errors";

export class FolderOptInRequired extends ProviderFailed {
  constructor() {
    super("Organizing on this server needs folders, which are not turned on");
  }
}
