import * as React from "react";

type PageLayerState = {
  readonly layer: HTMLElement | null;
  readonly setLayer: (node: HTMLElement | null) => void;
};

const PageLayerContext = React.createContext<PageLayerState>({
  layer: null,
  setLayer: () => undefined,
});

function PageLayerProvider({ children }: { readonly children: React.ReactNode }) {
  const [layer, setLayer] = React.useState<HTMLElement | null>(null);
  const value = React.useMemo(() => ({ layer, setLayer }), [layer]);
  return <PageLayerContext.Provider value={value}>{children}</PageLayerContext.Provider>;
}

function PageLayer() {
  const { setLayer } = React.useContext(PageLayerContext);
  return (
    <div
      ref={setLayer}
      data-slot="page-layer"
      className="pointer-events-none absolute inset-0 z-50"
    />
  );
}

const usePageLayer = () => React.useContext(PageLayerContext).layer ?? undefined;

export { PageLayer, PageLayerProvider, usePageLayer };
