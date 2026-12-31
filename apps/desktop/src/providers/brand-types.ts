import type { ComponentType } from "react";
import type { ProviderWording } from "./wording-types.ts";

/** How a registration looks and speaks; only the screens read it. */
export interface Brand {
  /** Its mark in the Connect list; a plain envelope without one. */
  readonly logo?: string;
  /** Its mark beside an account. */
  readonly Badge?: ComponentType;
  /** Its colour in the account switcher. */
  readonly dot?: string;
  readonly wording?: ProviderWording;
}
