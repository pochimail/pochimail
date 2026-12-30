import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";
import { SCENES } from "@pochimail/ui/illustrations/scenes";
import { t } from "./i18n.ts";

/* What the five jobs do not show, each beside a drawing of the app's. */
const FEATURES = [
  ["connections", "linked"],
  ["arrivals", "activity"],
  ["accounts", "setup"],
  ["local", "night"],
  ["notify", "overview"],
  ["settings", "settings"],
] as const;

export function Features({ locale }: { readonly locale: UserLocale }) {
  return (
    <section className="features">
      <h2>{t(locale, "home.features")}</h2>
      <ul>
        {FEATURES.map(([feature, universe]) => {
          const Drawing = SCENES[universe];
          return (
            <li key={feature}>
              <div className="scene" data-u={universe} aria-hidden="true">
                <Drawing />
              </div>
              <h3>{t(locale, `home.feature.${feature}`)}</h3>
              <p>{t(locale, `home.feature.${feature}.detail`)}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
