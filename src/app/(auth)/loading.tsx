// Mismo armado que layout.tsx (logo arriba, formulario sin tarjeta), para que
// al terminar de cargar no salte nada de lugar.
export default function Loading() {
  return (
    <div className="min-h-dvh flex flex-col bg-background animate-pulse">
      <div className="px-5 md:px-8 pb-2 pt-safe-4">
        <div className="h-8 w-16 bg-surface-container rounded-lg" />
      </div>
      <div className="flex-1 flex items-start md:items-center justify-center px-5 pt-6 pb-12 md:py-12">
        <div className="w-full max-w-md space-y-4">
          <div className="h-11 w-56 bg-surface-container rounded-lg" />
          <div className="h-4 w-64 bg-surface-container-low rounded" />
          <div className="space-y-3 pt-6">
            <div className="h-3 w-12 bg-surface-container-low rounded" />
            <div className="h-[50px] w-full bg-surface-container-low rounded-xl" />
            <div className="h-3 w-16 bg-surface-container-low rounded" />
            <div className="h-[50px] w-full bg-surface-container-low rounded-xl" />
          </div>
          <div className="h-[52px] w-full bg-primary/30 rounded-full mt-4" />
        </div>
      </div>
    </div>
  );
}
