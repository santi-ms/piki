export default function Loading() {
  return (
    <div className="px-4 md:px-12 py-8 max-w-5xl mx-auto animate-pulse">
      <div className="h-7 w-48 bg-surface-container rounded-lg mb-4" />
      <div className="h-12 w-full bg-surface-container-low rounded-full mb-6" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="bg-surface-container-lowest rounded-2xl overflow-hidden shadow-card"
          >
            <div className="aspect-video bg-surface-container" />
            <div className="p-4 space-y-2">
              <div className="h-5 w-3/4 bg-surface-container rounded" />
              <div className="h-4 w-1/2 bg-surface-container-low rounded" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
