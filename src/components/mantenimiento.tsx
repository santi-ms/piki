export function Mantenimiento() {
  return (
    <div className="min-h-dvh bg-background flex items-center justify-center px-4 py-12">
      <div
        role="status"
        className="bg-surface-container-lowest rounded-2xl p-8 max-w-md w-full shadow-card text-center"
      >
        <div
          className="size-20 mx-auto rounded-full bg-primary-container/30 flex items-center justify-center mb-5 text-4xl"
          aria-hidden
        >
          🛠️
        </div>
        <h1 className="text-headline-lg font-bold mb-3">
          Estamos realizando tareas de mantenimiento en la App!
        </h1>
        <p className="text-body-md text-on-surface-variant mb-6">
          Estamos trabajando para restablecer el servicio. Gracias por tu
          paciencia 🧡
        </p>
        <a
          href="/inicio"
          className="inline-flex items-center justify-center min-h-11 bg-primary text-on-primary font-bold px-6 py-3 rounded-full hover:opacity-95"
        >
          Reintentar
        </a>
      </div>
    </div>
  );
}
