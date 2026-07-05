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
      <div className="flex gap-4 min-w-max">
        <CategoryItem
          href="/inicio"
          label="Todos"
          isActive={!active}
          icon={<Store className="size-6" />}
        />
        {categories.map((cat) => {
          const Icon = categoryIcons[cat.slug] ?? Store;
          return (
            <CategoryItem
              key={cat.id}
              href={`/inicio?cat=${cat.slug}`}
              label={cat.name}
              isActive={active === cat.slug}
              icon={<Icon className="size-6" />}
            />
          );
        })}
      </div>
    </div>
  );
}

function CategoryItem({
  href,
  label,
  isActive,
  icon,
}: {
  href: string;
  label: string;
  isActive: boolean;
  icon: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`shrink-0 flex flex-col items-center gap-1.5 active:scale-95 transition-transform duration-150 ${
        isActive ? "text-primary" : "text-on-surface-variant"
      }`}
      style={{ transitionTimingFunction: "cubic-bezier(0.23,1,0.32,1)" }}
    >
      <span
        className={`size-14 rounded-2xl flex items-center justify-center transition-colors duration-200 ${
          isActive
            ? "bg-primary text-on-primary shadow-floating/40"
            : "bg-surface-container-lowest text-on-surface-variant shadow-card hover:bg-surface-container"
        }`}
      >
        {icon}
      </span>
      <span className="text-label-md font-semibold whitespace-nowrap">
        {label}
      </span>
    </Link>
  );
}
