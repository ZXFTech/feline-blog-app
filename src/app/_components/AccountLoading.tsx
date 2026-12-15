import { AppLoadingState } from "@/components/AppStatus";
import { AuthFrame } from "@/components/Auth/AuthFrame";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import { accountPageTitle } from "@/lib/auth/account-page-title";
import { cn } from "@/lib/utils";

interface AccountLoadingProps {
  pathname: string;
  message: string;
}

function SessionSkeleton() {
  return (
    <div className="grid gap-panel-gap-default">
      <Skeleton className="w-20" />
      <div className="flex flex-wrap gap-panel-gap-default">
        <Skeleton className="h-9 w-32 max-w-full" />
        <Skeleton className="h-9 w-32 max-w-full" />
      </div>
    </div>
  );
}

function FieldSkeleton({ wide = false }: { wide?: boolean }) {
  return (
    <div className={wide ? "col-span-full grid min-w-0 gap-1" : "grid min-w-0 gap-1"}>
      <Skeleton className="h-3.5 w-20 max-w-full" />
      <Skeleton className={wide ? "h-5 w-3/4" : "h-5 w-4/5"} />
    </div>
  );
}

export function AccountLoading({ pathname, message }: AccountLoadingProps) {
  const title = accountPageTitle(pathname);
  if (!title) return <AppLoadingState message={message} />;
  if (pathname === "/maintenance") {
    return (
      <AppLoadingState title={title} message={message}>
        <Skeleton className="h-9 w-28" />
      </AppLoadingState>
    );
  }

  const profile = pathname === "/profile";
  return (
    <AuthFrame title={title} variant={profile ? "settings" : "default"} showNavigation={false}>
      <LoadingStatus>{message}</LoadingStatus>
      <div
        aria-busy="true"
        className="@container/account-details grid min-w-0 gap-panel-gap-comfortable"
      >
        {profile ? (
          <>
            <div className="grid min-w-0 gap-2">
              <Skeleton className="w-20" />
              <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-x-4 gap-y-3">
                <FieldSkeleton />
                <FieldSkeleton />
                <FieldSkeleton wide />
              </div>
            </div>
            <div className="grid min-w-0 gap-2">
              <Skeleton className="w-12" />
              <div className="grid gap-x-4 gap-y-3 @min-[24rem]/account-details:grid-cols-2">
                <FieldSkeleton />
                <FieldSkeleton />
              </div>
              <Skeleton className="h-4 w-32 max-w-full" />
            </div>
            <SessionSkeleton />
          </>
        ) : pathname === "/auth/setup" ? (
          <>
            <div className="grid min-w-0 gap-panel-gap-default @min-[24rem]/account-details:grid-cols-2">
              <FieldSkeleton />
              <div className="grid min-w-0 gap-1">
                <Skeleton className="w-20" />
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-3.5 w-36 max-w-full" />
              </div>
            </div>
            <div className="flex items-center gap-panel-gap-default">
              <Skeleton className="size-4 shrink-0" />
              <Skeleton className="h-4 w-52 max-w-full" />
            </div>
            <Skeleton className="h-9" />
            <SessionSkeleton />
          </>
        ) : (
          <div className="grid gap-panel-gap-default">
            <Skeleton className="w-full max-w-80" />
            <div
              className={cn(
                "flex flex-wrap items-start gap-panel-gap-default",
                pathname === "/login" && "flex-col"
              )}
            >
              <Skeleton className="h-9 w-40 max-w-full" />
              <Skeleton className="h-9 w-28 max-w-full" />
            </div>
          </div>
        )}
      </div>
    </AuthFrame>
  );
}
