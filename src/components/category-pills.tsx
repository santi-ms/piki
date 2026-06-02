import Link from "next/link";
import { categoryIcons, Store } from "@/components/icons";

type Category = {
  id: string;
  slug: string;
  name: string;
  icon: string | null;
};

export function CategoryPills({
  categories,
  active,
}: {
  categories: Category[];
  active?: string;
}) {
  return (
    <div className="overflow-x-auto no-scrollbar -mx-4 md:mx-0 px-4 md:px-0">
      <div className="flex gap-3 min-w-max">
        <Link
          href="/inicio"
          className={`shrink-0 flex flex-col items-center gap-1.5 active:scale-95 transition-transform duration-150 ${
            !active ? "text-primary" : "text-on-surface-variant"
          }`}
          style={{ transitionTimingFunction: "cubic-bezier(0.23,1,0.32,1)" }}
        >
          <span
            className={`size-14 rounded-full flex items-center justify-center transition-colors duration-200 ${
              !active
                ? "bg-primary text-on-primary"
                : "bg-surface-container-high"
            }`}
          >
            <Store className="size-6" />
          </span>
          <span className="text-label-md font-semibold">Todos</span>
        </Link>
        {categories.map((cat) => {
          const Icon = categoryIcons[cat.slug] ?? Store;
          const isActive = active === cat.slug;
          return (
            <Link
              key={cat.id}
              href={`/inicio?cat=${cat.slug}`}
              className={`shrink-0 flex flex-col items-center gap-1.5 active:scale-95 transition-transform duration-150 ${
                isActive ? "text-primary" : "text-on-surface-variant"
              }`}
              style={{ transitionTimingFunction: "cubic-bezier(0.23,1,0.32,1)" }}
            >
              <span
                className={`size-14 rounded-full flex items-center justify-center transition-colors duration-200 ${
                  isActive
                    ? "bg-primary text-on-primary"
                    : "bg-surface-container-high hover:bg-surface-container-highest"
                }`}
              >
                <Icon className="size-6" />
              </span>
              <span className="text-label-md font-semibold whitespace-nowrap">
                {cat.name}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
