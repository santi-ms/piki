export default function Loading() {
  return (
    <div className="px-4 md:px-8 py-6 max-w-3xl mx-auto animate-pulse">
      <div className="flex items-center justify-between gap-4 mb-6">
        <div>
          <div className="h-7 w-32 bg-surface-container rounded-lg mb-2" />
          <div className="h-4 w-48 bg-surface-container-low rounded" />
        </div>
        <div className="h-10 w-28 bg-surface-container rounded-full" />
      </div>
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="bg-surface-container-lowest rounded-2xl p-4 shadow-card"
          >
            <div className="h-5 w-32 bg-surface-container rounded mb-2" />
            <div className="h-4 w-full bg-surface-container-low rounded mb-1" />
            <div className="h-4 w-2/3 bg-surface-container-low rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}
