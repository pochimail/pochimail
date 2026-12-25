import { z } from "zod";

export const osChannels = {
  openMailAppLink: "os:open-mail-app-link",
  showInFinder: "os:show-in-finder",
  chooseFolder: "os:choose-folder",
  openGmailSearch: "os:open-gmail-search",
  openGmailMessage: "os:open-gmail-message",
  eraseEverything: "os:erase-everything",
} as const;

const mailAppSchemes = new Set(["mailto:", "message:"]);
export const mailAppLinkSchema = z
  .string()
  .max(2048)
  .refine((value) => {
    try {
      return mailAppSchemes.has(new URL(value).protocol);
    } catch {
      return false;
    }
  }, "not a mail-app link");

export const folderPathSchema = z
  .string()
  .min(1)
  .max(4096)
  .refine((value) => !value.includes("\0"), "invalid path");

export const chosenFolderSchema = z.string().min(1).nullable();
