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

function Links({ ctx }: { readonly ctx: PageContext }) {
  const { locale, repositoryUrl, installers } = ctx;
  const latest = `${repositoryUrl}/releases/latest/download`;
  const files = SYSTEMS.flatMap(({ name, extensions }) =>
    extensions.flatMap((extension) =>
      installers
        .filter((file) => file.endsWith(`.${extension}`))
        .map((file) => ({ file, label: `${name} (.${extension})` })),
    ),
  );
  return (
    <>
      {SYSTEMS.map(({ os, name, extensions }) => {
        const file = installers.find((each) => each.endsWith(`.${extensions[0]}`));
        return (
          <Button key={os} asChild size="lg" className="download" data-for={os}>
            <a href={`${latest}/${file}`}>
              <Icon name="download" />
              {t(locale, "download.for", { os: name })}
            </a>
          </Button>
        );
      })}
      <details className="others">
        <summary>
          <span className="with-button">{t(locale, "download.others")}</span>
          <span className="without-button">{t(locale, "download.all")}</span>
        </summary>
        <ul>
          {files.map(({ file, label }) => (
            <li key={file}>
              <a href={`${latest}/${file}`}>{label}</a>
            </li>
          ))}
          <li>
            <a href={`${latest}/SHA256SUMS`}>{t(locale, "download.checksums")}</a>
          </li>
        </ul>
      </details>
    </>
  );
}

export function Download({ ctx }: { readonly ctx: PageContext }) {
  const { locale, released, repositoryUrl } = ctx;
  return (
    <div className="get">
      {released ? (
        <Links ctx={ctx} />
      ) : (
        <>
          <p className="soon">{t(locale, "download.soon")}</p>
          <Button asChild size="lg" className="download">
            <a href={repositoryUrl}>{t(locale, "download.follow")}</a>
          </Button>
        </>
      )}
      <p className="phone-note">{t(locale, "download.phone")}</p>
      <div className="fine">
        <p>{t(locale, "download.provider")}</p>
        <details>
          <summary>{t(locale, "download.unsigned.title")}</summary>
          <p>{t(locale, "download.unsigned.intro")}</p>
          <p>{t(locale, "download.unsigned.mac")}</p>
          <p>{t(locale, "download.unsigned.windows")}</p>
        </details>
      </div>
    </div>
  );
}
