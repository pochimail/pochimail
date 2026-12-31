import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import type { PageContext } from "./context.ts";
import { t } from "./i18n.ts";

const SYSTEMS = [
  { os: "mac", name: "macOS", extensions: ["dmg"], verify: "shasum -a 256" },
  { os: "windows", name: "Windows", extensions: ["exe"], verify: "Get-FileHash" },
  { os: "linux", name: "Linux", extensions: ["AppImage", "deb", "rpm"], verify: "sha256sum" },
] as const;

/* One button for the visitor's system. A Mac gets Apple silicon unless its browser says Intel. */
const PRIMARY = [
  { os: "mac", name: "Mac", arch: "arm64", ends: "-mac-arm64.dmg" },
  { os: "mac", name: "Mac", arch: "x64", ends: "-mac-x64.dmg" },
  { os: "windows", name: "Windows", arch: undefined, ends: ".exe" },
  { os: "linux", name: "Linux", arch: undefined, ends: ".AppImage" },
] as const;

/* What the other files are called, seen from each system. */
const MORE = ["mac", "mac-x64", "windows", "linux"] as const;

export function Download({ ctx }: { readonly ctx: PageContext }) {
  const { locale, release, repositoryUrl, installers } = ctx;
  const latest = `${repositoryUrl}/releases/latest`;
  /* A file comes from the release its checksum was read from, so the two always match. Without a
     readable release the files may not exist, so every link opens the page. */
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
      {PRIMARY.flatMap(({ os, name, arch, ends }) =>
        installers
          .filter((file) => file.endsWith(ends))
          .map((file) => (
            <Button
              key={file}
              asChild
              size="lg"
              variant="primary"
              className="download"
              data-for={os}
              data-build={arch}
            >
              <a href={hrefOf(file)}>
                <Icon name="download" />
                {t(locale, "download.for", { os: name })}
              </a>
            </Button>
          )),
      )}
      {release === undefined && (
        <p className="unavailable">
          {t(locale, "download.unavailable")} <a href={latest}>{t(locale, "download.releases")}</a>
        </p>
      )}
      <details className="others">
        <summary>
          {MORE.map((from) => (
            <span key={from} data-from={from}>
              {t(locale, `download.more.${from}`)}
            </span>
          ))}
          <span data-from="none">{t(locale, "download.all")}</span>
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
