import { PochiStill } from "@pochimail/ui/illustrations/pochi";
import { renderToStaticMarkup } from "react-dom/server";
import type { PageContext } from "./context.ts";
import { Home } from "./home.tsx";
import { Privacy } from "./privacy.tsx";

export const renderPage = (ctx: PageContext): string =>
  `<!doctype html>${renderToStaticMarkup(ctx.page === "home" ? <Home ctx={ctx} /> : <Privacy ctx={ctx} />)}`;

export const renderFavicon = (): string =>
  renderToStaticMarkup(<PochiStill pose="idle" theme="light" />);
