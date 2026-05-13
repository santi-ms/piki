export default function Loading() {
  return (
    <div className="min-h-dvh flex flex-col bg-background animate-pulse">
      <div className="px-6 py-5">
        <div className="h-8 w-20 bg-surface-container rounded-lg" />
      </div>
      <div className="flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md bg-surface-container-lowest rounded-2xl p-6 shadow-card space-y-4">
          <div className="h-7 w-48 bg-surface-container rounded-lg" />
          <div className="h-4 w-64 bg-surface-container-low rounded" />
          <div className="space-y-3 pt-4">
            <div className="h-3 w-12 bg-surface-container-low rounded" />
            <div className="h-12 w-full bg-surface-container-low rounded-xl" />
            <div className="h-3 w-16 bg-surface-container-low rounded" />
            <div className="h-12 w-full bg-surface-container-low rounded-xl" />
          </div>
          <div className="h-12 w-full bg-primary/30 rounded-full mt-4" />
        </div>
      </div>
    </div>
  );
}
