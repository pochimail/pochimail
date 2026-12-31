import { Icon, type IconName } from "@pochimail/ui/components/icon";
import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";
import { settingsMessages } from "@pochimail/ui/i18n/settings-messages.ts";

const THEMES: readonly (readonly [theme: "system" | "light" | "dark", icon: IconName])[] = [
  ["system", "device"],
  ["light", "sun"],
  ["dark", "moon"],
];

/* One button that steps system, light, dark. No React runs in the browser: the head script steps and remembers. */
export function ThemeControl({ locale }: { readonly locale: UserLocale }) {
  const words = settingsMessages[locale];
  const name = words["appearance.theme"].text;
  const labels = Object.fromEntries(
    THEMES.map(([theme]) => [theme, `${name}: ${words[`appearance.theme.${theme}`].text}`]),
  );
  return (
    <button
      type="button"
      className="theme"
      data-theme-cycle
      data-theme-now="system"
      data-labels={JSON.stringify(labels)}
      aria-label={labels.system}
      title={labels.system}
    >
      {THEMES.map(([theme, icon]) => (
        <span key={theme} data-for-theme={theme}>
          <Icon name={icon} />
        </span>
      ))}
    </button>
  );
}
