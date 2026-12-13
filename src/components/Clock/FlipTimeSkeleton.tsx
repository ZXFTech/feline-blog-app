import { Fragment } from "react";
import { Skeleton } from "@/components/ui/skeleton";

export function FlipTimeSkeleton({ pairs }: { pairs: 2 | 3 }) {
  const digitClassName =
    "h-[var(--flip-clock-face-size,50px)] w-[var(--flip-clock-digit-width,48px)]";

  return (
    <div className="flip-clock" aria-hidden="true">
      {Array.from({ length: pairs }, (_, index) => (
        <Fragment key={index}>
          {index > 0 ? <Skeleton className="separator h-5 w-1" /> : null}
          <Skeleton className={digitClassName} />
          <Skeleton className={digitClassName} />
        </Fragment>
      ))}
    </div>
  );
}
