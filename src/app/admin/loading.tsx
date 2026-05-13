export default function Loading() {
  return (
    <div className="px-4 md:px-8 py-6 max-w-5xl mx-auto animate-pulse">
      <div className="h-8 w-64 bg-surface-container rounded-lg mb-6" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="bg-surface-container-lowest rounded-2xl p-4 shadow-card"
          >
            <div className="h-3 w-20 bg-surface-container-low rounded mb-2" />
            <div className="h-7 w-12 bg-surface-container rounded" />
          </div>
        ))}
      </div>
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="bg-surface-container-lowest rounded-2xl p-4 shadow-card"
          >
            <div className="h-5 w-48 bg-surface-container rounded mb-2" />
            <div className="h-4 w-32 bg-surface-container-low rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}
