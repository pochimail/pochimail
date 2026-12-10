import { renderToStaticMarkup } from "react-dom/server";
import type { PageContext } from "./context.ts";
import { Home } from "./home.tsx";
import { Privacy } from "./privacy.tsx";

export const renderPage = (ctx: PageContext): string =>
  `<!doctype html>${renderToStaticMarkup(ctx.page === "home" ? <Home ctx={ctx} /> : <Privacy ctx={ctx} />)}`;
