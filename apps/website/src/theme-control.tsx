import { Icon, type IconName } from "@pochimail/ui/components/icon";
import { SegmentedRadioGroup, SegmentedRadioItem } from "@pochimail/ui/components/radio-group";
import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";
import { settingsMessages } from "@pochimail/ui/i18n/settings-messages.ts";

const THEMES: readonly (readonly [theme: "system" | "light" | "dark", icon: IconName])[] = [
  ["system", "device"],
  ["light", "sun"],
  ["dark", "moon"],
];

/* The app's compact theme switch. No React runs in the browser: the head script picks and remembers. */
export function ThemeControl({ locale }: { readonly locale: UserLocale }) {
  const words = settingsMessages[locale];
  return (
    <SegmentedRadioGroup
      value="system"
      aria-label={words["appearance.theme"].text}
      className="p-0.5"
    >
      {THEMES.map(([theme, icon]) => {
        const label = words[`appearance.theme.${theme}`].text;
        return (
          <SegmentedRadioItem
            key={theme}
            value={theme}
            aria-label={label}
            title={label}
            data-theme-choice={theme}
            className="h-7 min-w-8 px-2"
          >
            <Icon name={icon} className="size-3.5" />
          </SegmentedRadioItem>
        );
      })}
    </SegmentedRadioGroup>
  );
}
