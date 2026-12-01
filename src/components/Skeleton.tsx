/** Grey shimmer placeholders shown while data loads. */

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-gray-200/80 ${className}`} aria-hidden="true" />;
}

/** Placeholder for the doctor cards on Find Doctors. */
export function DoctorCardsSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading doctors">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-xl border p-5">
          <Skeleton className="mb-4 h-72 w-full" />
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="mt-2 h-4 w-full" />
          <Skeleton className="mt-3 h-4 w-1/3" />
        </div>
      ))}
    </div>
  );
}

/** Placeholder for a doctor profile page. */
export function ProfileSkeleton() {
  return (
    <div className="mx-auto max-w-5xl px-6 pb-20 pt-32" role="status" aria-label="Loading profile">
      <Skeleton className="h-4 w-24" />
      <div className="mt-6 grid gap-10 md:grid-cols-[320px_1fr]">
        <Skeleton className="h-96 w-full rounded-2xl" />
        <div className="space-y-4">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-4 w-1/4" />
          <Skeleton className="mt-6 h-20 w-full" />
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-10 w-3/4" />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Placeholder for a row of stat cards and a panel (admin and hospital dashboards). */
export function DashboardSkeleton() {
  return (
    <div className="mt-8 space-y-6" role="status" aria-label="Loading">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-24 w-full rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-64 w-full rounded-2xl" />
    </div>
  );
}

/** Placeholder for the hospital map and list. */
export function MapListSkeleton({ height = "h-[300px] md:h-[420px]" }: { height?: string }) {
  return (
    <div className="flex flex-col gap-6 md:flex-row md:gap-8" role="status" aria-label="Loading hospitals">
      <Skeleton className={`w-full rounded-2xl md:w-2/3 ${height}`} />
      <div className="w-full space-y-4 md:w-1/3">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-28 w-full rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

/** Placeholder for the alternating rows on the Hospitals page. */
export function HospitalRowsSkeleton() {
  return (
    <div className="space-y-28" role="status" aria-label="Loading hospitals">
      {Array.from({ length: 2 }, (_, i) => (
        <div key={i} className="grid items-center gap-14 md:grid-cols-2">
          <Skeleton className="aspect-[3/2] w-full rounded-2xl" />
          <div className="space-y-4">
            <Skeleton className="h-12 w-3/4" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-32 w-full rounded-2xl" />
          </div>
        </div>
      ))}
    </div>
  );
}
