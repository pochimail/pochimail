import { MotionProvider } from "@pochimail/ui/components/motion-provider";
import { Switch } from "@pochimail/ui/components/switch";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useState } from "react";
import { useAppearance } from "#renderer/features/settings/appearance.tsx";
import {
  PAGE_MAIN_CLASS,
  PAGE_TITLE_CLASS,
  SECTION_TITLE_CLASS,
} from "#renderer/lib/screen-heading.tsx";
import { dataEntries, type GalleryEntry, motionEntries, stateEntries } from "./gallery-entries.tsx";

function Section({
  kind,
  title,
  entries,
}: {
  kind: string;
  title: string;
  entries: GalleryEntry[];
}) {
  return (
    <section aria-labelledby={`gallery-${kind}`}>
      <h2 id={`gallery-${kind}`} className={SECTION_TITLE_CLASS}>
        {title}
      </h2>
      <ul className="m-0 mt-4 list-none p-0">
        {entries.map((entry) => (
          <li
            key={entry.id}
            data-gallery-entry={`${kind}:${entry.id}`}
            className="border-t border-border py-6"
          >
            {/* Dev-only label: the story's export name, deliberately outside the i18n catalog. */}
            <h3 className="mb-3 text-ui text-muted-foreground">{entry.name}</h3>
            <div className="max-w-105">{entry.render()}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Dev/E2E only (router.tsx): every required state and motion moment, with theme and reduced-motion toggles. */
export function DevGalleryPage() {
  const t = useT();
  const { resolvedTheme, selectTheme } = useAppearance();
  const dark = resolvedTheme === "dark";
  const [reduceMotion, setReduceMotion] = useState(false);

  return (
    <MotionProvider animations={!reduceMotion}>
      <main className={PAGE_MAIN_CLASS}>
        <h1 className={PAGE_TITLE_CLASS}>{t("devGallery.title")}</h1>
        <p className="mt-4 text-muted-foreground">{t("devGallery.description")}</p>
        <div className="mt-6 flex flex-wrap gap-8">
          <div className="flex items-center gap-2">
            <Switch
              id="gallery-dark"
              checked={dark}
              onCheckedChange={(checked) => void selectTheme(checked ? "dark" : "system")}
            />
            <label htmlFor="gallery-dark">{t("devGallery.dark")}</label>
          </div>
          <div className="flex items-center gap-2">
            <Switch
              id="gallery-reduceMotion"
              checked={reduceMotion}
              onCheckedChange={setReduceMotion}
            />
            <label htmlFor="gallery-reduceMotion">{t("devGallery.reduceMotion")}</label>
          </div>
        </div>
        <Section kind="state" title={t("devGallery.states")} entries={stateEntries} />
        <Section kind="motion" title={t("devGallery.motion")} entries={motionEntries} />
        <Section kind="data" title={t("devGallery.data")} entries={dataEntries} />
      </main>
    </MotionProvider>
  );
}
