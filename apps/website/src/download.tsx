import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import type { PageContext } from "./context.ts";
import { t } from "./i18n.ts";

/* The first match is the one a visitor on that system gets as the button. */
const SYSTEMS = [
  { os: "mac", name: "macOS", extensions: ["dmg"] },
  { os: "windows", name: "Windows", extensions: ["exe"] },
  { os: "linux", name: "Linux", extensions: ["AppImage", "deb", "rpm"] },
] as const;

export function Download({ ctx }: { readonly ctx: PageContext }) {
  const { locale, released, repositoryUrl, installers } = ctx;
  const latest = `${repositoryUrl}/releases/latest`;
  /* A release's files answer "not found" until it is published, so until then every link opens the page. */
  const hrefOf = (file: string | undefined) => (released ? `${latest}/download/${file}` : latest);
  const nameOf = (file: string, system: string): string => {
    if (file.includes("-mac-arm64")) return t(locale, "download.macArm");
    return file.includes("-mac-x64") ? t(locale, "download.macIntel") : system;
  };
  const files = SYSTEMS.flatMap(({ name, extensions }) =>
    extensions.flatMap((extension) =>
      installers
        .filter((file) => file.endsWith(`.${extension}`))
        .map((file) => ({ file, label: `${nameOf(file, name)} (.${extension})` })),
    ),
  );
  return (
    <div className="get">
      {SYSTEMS.flatMap(({ os, name, extensions }) =>
        installers
          .filter((file) => file.endsWith(`.${extensions[0]}`))
          .map((file) => (
            <Button key={file} asChild size="lg" className="download" data-for={os}>
              <a href={hrefOf(file)}>
                <Icon name="download" />
                {t(locale, "download.for", { os: nameOf(file, name) })}
              </a>
            </Button>
          )),
      )}
      <p className="system-note" data-for="mac">
        {t(locale, "download.intelNote")}
      </p>
      <details className="others">
        <summary>
          <span className="with-button">{t(locale, "download.others")}</span>
          <span className="without-button">{t(locale, "download.all")}</span>
        </summary>
        <ul>
          {files.map(({ file, label }) => (
            <li key={file}>
              <a href={hrefOf(file)}>{label}</a>
            </li>
          ))}
          <li>
            <a href={hrefOf("SHA256SUMS")}>{t(locale, "download.checksums")}</a>
          </li>
        </ul>
      </details>
      <p className="phone-note">{t(locale, "download.phone")}</p>
    </div>
  );
}
