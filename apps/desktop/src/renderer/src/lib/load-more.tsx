import { Button, type ButtonProps } from "@pochimail/ui/components/button";
import { cn } from "@pochimail/ui/lib/utils";

type LoadMoreProps = ButtonProps & {
  readonly pages: {
    readonly hasNextPage: boolean;
    readonly isFetchingNextPage: boolean;
    readonly fetchNextPage: () => unknown;
  };
};

export function LoadMore({ pages, className, ...props }: LoadMoreProps) {
  if (!pages.hasNextPage) return null;
  return (
    <Button
      className={cn("self-start", className)}
      disabled={pages.isFetchingNextPage}
      onClick={() => void pages.fetchNextPage()}
      {...props}
    />
  );
}
