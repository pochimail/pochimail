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
import type { ReactNode } from "react";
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

function ThemeSegment({
  value,
  className,
  children,
}: {
  readonly value: Theme;
  readonly className?: string;
  readonly children?: ReactNode;
}) {
  const t = useT();
  const label = t(`appearance.theme.${value}`);
  return (
    <SegmentedRadioItem value={value} aria-label={label} title={label} className={className}>
      {children ?? label}
    </SegmentedRadioItem>
  );
}

export function ThemeSegments({
  className,
  children = THEMES.map((value) => <ThemeSegment key={value} value={value} />),
}: {
  readonly className?: string;
  readonly children?: ReactNode;
}) {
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
      className={className}
    >
      {children}
    </SegmentedRadioGroup>
  );
}

function LanguageName() {
  const { locale } = useAppearance();
  const t = useT();
  return t(LOCALE_LABELS[locale]);
}

export function LanguageDropdown({
  className,
  children = (
    <>
      <LanguageName />
      <Icon name="down" />
    </>
  ),
}: {
  readonly className?: string;
  readonly children?: ReactNode;
}) {
  const { locale, selectLocale } = useAppearance();
  const t = useT();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="secondary" size="sm" className={className}>
          <span className="sr-only">{t("appearance.language")}</span>
          {children}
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
      <ThemeSegments className="p-0.5">
        {THEMES.map((value) => (
          <ThemeSegment key={value} value={value} className="h-7 min-w-8 px-2">
            <Icon name={THEME_ICONS[value]} className="size-3.5" />
          </ThemeSegment>
        ))}
      </ThemeSegments>
      <LanguageDropdown className="border-0 bg-muted hover:bg-accent @max-phone:w-7.5 @max-phone:px-0 @max-phone:has-[>svg]:px-0">
        <Icon name="globe" className="size-4 @phone:hidden" />
        <span className="max-w-40 truncate @max-phone:hidden">
          <LanguageName />
        </span>
        <Icon name="down" className="@max-phone:hidden" />
      </LanguageDropdown>
    </div>
  );
}
