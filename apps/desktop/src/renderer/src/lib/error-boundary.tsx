import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { Component, type ErrorInfo, type ReactNode } from "react";
import { ErrorScreen } from "./error-screen.tsx";

type Props = { children: ReactNode };
type State = { error: Error | null };

function ErrorState({ error }: { error: Error }) {
  const t = useT();
  return (
    <ErrorScreen
      title={t("shell.error.title")}
      description={t("shell.error.body")}
      details={error.message}
      onRetry={() => window.location.reload()}
    />
  );
}

export class AppErrorBoundary extends Component<Props, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(
      JSON.stringify({
        event: "renderer-error",
        message: error.message,
        stack: error.stack,
        componentStack: info.componentStack,
      }),
    );
  }

  override render(): ReactNode {
    if (this.state.error !== null) {
      return <ErrorState error={this.state.error} />;
    }
    return this.props.children;
  }
}
