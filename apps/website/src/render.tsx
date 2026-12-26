import { renderToStaticMarkup } from "react-dom/server";
import type { PageContext } from "./context.ts";
import { Home } from "./home.tsx";
import { NotFound } from "./not-found.tsx";
import { Privacy } from "./privacy.tsx";
import type { Page } from "./site.ts";

const PAGE_VIEWS: Readonly<Record<Page, typeof Home>> = {
  home: Home,
  privacy: Privacy,
  notFound: NotFound,
};

export const renderPage = (ctx: PageContext): string => {
  const View = PAGE_VIEWS[ctx.page];
  return `<!doctype html>${renderToStaticMarkup(<View ctx={ctx} />)}`;
};
