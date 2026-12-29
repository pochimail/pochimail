import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import type { PageContext } from "./context.ts";
import { t } from "./i18n.ts";

/* `buttons` are the formats a visitor on that system gets as buttons, the preferred one first. */
const SYSTEMS = [
  {
    os: "mac",
    name: "macOS",
    extensions: ["dmg"],
    buttons: ["dmg"],
    verify: "shasum -a 256",
  },
  {
    os: "windows",
    name: "Windows",
    extensions: ["exe"],
    buttons: ["exe"],
    verify: "Get-FileHash",
  },
  {
    os: "linux",
    name: "Linux",
    extensions: ["AppImage", "deb", "rpm"],
    buttons: ["AppImage", "deb"],
    verify: "sha256sum",
  },
] as const;

export function Download({ ctx }: { readonly ctx: PageContext }) {
  const { locale, release, repositoryUrl, installers } = ctx;
  const latest = `${repositoryUrl}/releases/latest`;
  /* Without a readable release its files may not exist, so every link opens the page. */
  /* The release the checksums were read from, so a file and its hash always match. */
  const hrefOf = (file: string) =>
    release ? `${repositoryUrl}/releases/download/v${release.version}/${file}` : latest;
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
      {SYSTEMS.flatMap(({ os, name, buttons }) =>
        buttons.flatMap((extension, rank) =>
          installers
            .filter((file) => file.endsWith(`.${extension}`))
            .map((file) => (
              <Button
                key={file}
                asChild
                size="lg"
                variant={rank === 0 ? "primary" : "secondary"}
                className="download"
                data-for={os}
              >
                <a href={hrefOf(file)}>
                  <Icon name="download" />
                  {t(locale, "download.for", { os: nameOf(file, name) })}
                  {buttons.length > 1 && ` (.${extension})`}
                </a>
              </Button>
            )),
        ),
      )}
      {release === undefined && (
        <p className="unavailable">
          {t(locale, "download.unavailable")} <a href={latest}>{t(locale, "download.releases")}</a>
        </p>
      )}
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
            <details className="verify">
              <summary>{t(locale, "download.verify")}</summary>
              <p>{t(locale, "download.verifyHow")}</p>
              {SYSTEMS.map(({ os, name, verify }) => (
                <p key={os}>
                  {name}: <code>{verify} Pochimail-*</code>
                </p>
              ))}
              {release && (
                <div className="hashes">
                  <p>{t(locale, "download.hashes", { version: release.version })}</p>
                  <dl>
                    {release.files.map(({ name, sha256 }) => (
                      <div key={name}>
                        <dt>{name}</dt>
                        <dd>
                          <code>{sha256}</code>
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </details>
          </li>
          <li>
            <a href={`${repositoryUrl}/releases`}>{t(locale, "download.releases")}</a>
          </li>
        </ul>
      </details>
      <p className="phone-note">{t(locale, "download.phone")}</p>
    </div>
  );
}
