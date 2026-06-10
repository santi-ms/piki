type PlaceholderSize = "sm" | "md" | "lg";

const SIZE_CLASSES: Record<PlaceholderSize, { box: string; emoji: string }> = {
  sm: { box: "size-14 rounded-lg", emoji: "text-2xl" },
  md: { box: "size-20 rounded-lg", emoji: "text-4xl" },
  lg: { box: "size-28 rounded-xl", emoji: "text-5xl" },
};

const CATEGORY_EMOJI: Record<string, string> = {
  comida: "🍕",
  farmacia: "💊",
  super: "🛒",
  bebidas: "🍷",
  mascotas: "🐶",
  floreria: "💐",
  regalos: "🎁",
  indumentaria: "👕",
  otros: "📦",
};

// Friendly fallback for products without an image. Resolves to the
// category's emoji so the visual gives a hint of what kind of product it
// is. Always renders the same frame size as the equivalent <Image>, so
// layout doesn't shift when callers swap one for the other.
export function ProductImagePlaceholder({
  size = "md",
  category,
  className = "",
}: {
  size?: PlaceholderSize;
  category?: string | null;
  className?: string;
}) {
  const emoji = (category && CATEGORY_EMOJI[category]) ?? CATEGORY_EMOJI.otros;
  const cls = SIZE_CLASSES[size];
  return (
    <div
      className={`${cls.box} bg-surface-container flex items-center justify-center shrink-0 ${className}`}
      aria-hidden
    >
      <span className={cls.emoji}>{emoji}</span>
    </div>
  );
}
