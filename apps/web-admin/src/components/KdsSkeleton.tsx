// apps/web-admin/src/components/KdsSkeleton.tsx
/**
 * Skeleton de carga para las tarjetas del KDS.
 * Se muestra durante el fetch inicial.
 */
export function KdsSkeleton() {
  return (
    <div className="grid h-full grid-cols-1 gap-6 md:grid-cols-3">
      {[0, 1, 2].map((col) => (
        <div key={col} className="flex flex-col gap-4">
          {/* Header de columna skeleton */}
          <div className="flex items-center gap-3">
            <div className="h-1 w-8 rounded-full animate-shimmer" />
            <div className="h-4 w-24 rounded-md animate-shimmer" />
          </div>

          {/* Tarjetas skeleton */}
          {Array.from({ length: col === 0 ? 3 : col === 1 ? 2 : 1 }).map((_, i) => (
            <div
              key={i}
              className="flex flex-col gap-4 rounded-xl border border-white/5
                         bg-[#16161d] p-4"
            >
              <div className="flex justify-between">
                <div className="flex flex-col gap-2">
                  <div className="h-3 w-12 rounded animate-shimmer" />
                  <div className="h-6 w-20 rounded-md animate-shimmer" />
                </div>
                <div className="flex flex-col items-end gap-2">
                  <div className="h-6 w-24 rounded-full animate-shimmer" />
                  <div className="h-3 w-12 rounded animate-shimmer" />
                </div>
              </div>
              <div className="space-y-2">
                {Array.from({ length: 2 + i }).map((_, j) => (
                  <div key={j} className="flex items-center gap-2">
                    <div className="h-6 w-6 rounded-md animate-shimmer" />
                    <div className="h-4 flex-1 rounded animate-shimmer" />
                  </div>
                ))}
              </div>
              <div className="mt-2 h-10 rounded-lg animate-shimmer" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
