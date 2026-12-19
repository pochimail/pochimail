import { PochiStill } from "@pochimail/ui/illustrations/pochi";
import { CleanupScene } from "@pochimail/ui/illustrations/scenes";
import { renderToStaticMarkup } from "react-dom/server";

const SOCIAL = { width: 1200, height: 630 };

const stylesheet = (file: string) => new URL(`../../src/styles/${file}`, import.meta.url).href;

const CSS = `body{margin:0;width:${SOCIAL.width}px;height:${SOCIAL.height}px;overflow:hidden;font-family:var(--font-sans)}
.card{position:relative;width:100%;height:100%;background:var(--u-wall);overflow:hidden;isolation:isolate}
.card::before{content:"";position:absolute;inset:auto 0 0 0;height:44px;background:var(--u-far);z-index:-1}
.scene{position:absolute;right:-30px;bottom:0;height:430px;z-index:-1}.scene svg{height:100%;width:auto;display:block}
.txt{position:absolute;left:72px;top:84px;width:560px}.txt img{height:58px;display:block}
h1{font:450 64px/1.02 var(--font-display);letter-spacing:-.02em;margin:34px 0 0;color:var(--foreground)}
p{font-size:23px;color:var(--muted-foreground);margin:18px 0 0}.pochi{position:absolute;left:470px;bottom:30px;width:250px}`;

function Card({ logo }: { logo: string }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <link rel="stylesheet" href={stylesheet("tokens.css")} />
        <link rel="stylesheet" href={stylesheet("theme.css")} />
        <style>{CSS}</style>
      </head>
      <body>
        <div className="card" data-u="cleanup">
          <div className="scene">
            <CleanupScene />
          </div>
          <div className="txt">
            <img
              alt="Pochimail"
              src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(logo)}`}
            />
            <h1>Your mailbox, sorted on your computer.</h1>
            <p>Free and open source · macOS, Windows, Linux</p>
          </div>
          <div className="pochi">
            <PochiStill pose="happy" theme="light" lod="std" />
          </div>
        </div>
      </body>
    </html>
  );
}

const socialHtml = (logo: string) => `<!doctype html>${renderToStaticMarkup(<Card logo={logo} />)}`;

export { SOCIAL, socialHtml };
