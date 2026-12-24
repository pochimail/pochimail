import { Button } from "@pochimail/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@pochimail/ui/components/dropdown-menu";
import { Icon, type IconName } from "@pochimail/ui/components/icon";
import { SegmentedRadioGroup, SegmentedRadioItem } from "@pochimail/ui/components/radio-group";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { MessageKey, UserLocale } from "@pochimail/ui/i18n/messages.ts";
import { cn } from "@pochimail/ui/lib/utils";
import { SETTINGS_LOCALES, THEMES, type Theme } from "#shared/settings.ts";
import { useAppearance } from "./appearance.tsx";

const THEME_ICONS: Record<Theme, IconName> = {
  system: "device",
  light: "sun",
  dark: "moon",
};
const LOCALE_LABELS: Record<UserLocale, MessageKey> = {
  en: "appearance.locale.en",
  fr: "appearance.locale.fr",
  ja: "appearance.locale.ja",
};

export function ThemeSegments({ compact = false }: { compact?: boolean }) {
  const { theme, selectTheme } = useAppearance();
  const t = useT();
  return (
    <SegmentedRadioGroup
      value={theme}
      aria-label={t("appearance.theme")}
      onValueChange={(value) => {
        const next = THEMES.find((item) => item === value);
        if (next !== undefined) void selectTheme(next);
      }}
      className={cn(compact && "p-0.5")}
    >
      {THEMES.map((value) => {
        const label = t(`appearance.theme.${value}`);
        return (
          <SegmentedRadioItem
            key={value}
            value={value}
            aria-label={label}
            title={label}
            className={cn(compact && "h-7 min-w-8 px-2")}
          >
            {compact ? <Icon name={THEME_ICONS[value]} className="size-3.5" /> : label}
          </SegmentedRadioItem>
        );
      })}
    </SegmentedRadioGroup>
  );
}

export function LanguageDropdown({ compact = false }: { compact?: boolean }) {
  const { locale, selectLocale } = useAppearance();
  const t = useT();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="secondary"
          size="sm"
          className={cn(
            compact &&
              "border-0 bg-muted hover:bg-accent @max-phone:w-7.5 @max-phone:px-0 @max-phone:has-[>svg]:px-0",
          )}
        >
          <span className="sr-only">{t("appearance.language")}</span>
          {compact ? (
            <>
              <Icon name="globe" className="size-4 @phone:hidden" />
              <span className="max-w-40 truncate @max-phone:hidden">
                {t(LOCALE_LABELS[locale])}
              </span>
              <Icon name="down" className="@max-phone:hidden" />
            </>
          ) : (
            <>
              {t(LOCALE_LABELS[locale])}
              <Icon name="down" />
            </>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup
          value={locale}
          onValueChange={(value) => {
            const next = SETTINGS_LOCALES.find((item) => item === value);
            if (next !== undefined) void selectLocale(next);
          }}
        >
          {SETTINGS_LOCALES.map((value) => (
            <DropdownMenuRadioItem key={value} value={value}>
              {t(LOCALE_LABELS[value])}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppearanceControls() {
  return (
    <div data-slot="appearance-controls" className="flex items-center gap-2">
      <ThemeSegments compact />
      <LanguageDropdown compact />
    </div>
  );
}
