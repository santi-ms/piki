"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  ListOrdered,
  Store,
  ChevronLeft,
  ShoppingBag,
  User,
  Wallet,
} from "@/components/icons";
import { cn } from "@/lib/utils";

type Business = { id: string; slug: string; name: string };

export function AdminNav({ businesses }: { businesses: Business[] }) {
  const pathname = usePathname();
  // Try to extract current business slug from /admin/[slug]/...
  const m = pathname.match(/^\/admin\/([^/]+)/);
  const currentSlug = m?.[1];
  const current = businesses.find((b) => b.slug === currentSlug);

  return (
    <nav className="md:sticky md:top-0 md:h-dvh md:w-64 md:shrink-0 bg-surface-container-low border-b md:border-b-0 md:border-r border-outline-variant/60 flex md:flex-col items-stretch z-30">
      <div className="px-5 py-4 flex md:flex-col md:items-start gap-4 md:gap-3 items-center justify-between flex-1 md:flex-none">
        <Link
          href="/inicio"
          className="text-headline-md text-primary font-black flex items-center gap-1"
        >
          <ChevronLeft className="size-4" />
          Piki
        </Link>
        <span className="hidden md:block text-label-md text-on-surface-variant">
          Panel del comercio
        </span>
      </div>

      {businesses.length > 0 && (
        <div className="hidden md:block px-3 mb-2">
          <p className="text-label-md text-on-surface-variant px-2 mb-1">
            Mi comercio
          </p>
          <ul className="space-y-1">
            {businesses.map((b) => (
              <li key={b.id}>
                <Link
                  href={`/admin/${b.slug}`}
                  className={cn(
                    "flex items-center gap-2 px-3 py-2 rounded-lg text-body-sm",
                    currentSlug === b.slug
                      ? "bg-primary-container/20 text-primary font-semibold"
                      : "text-on-surface hover:bg-surface-container-high",
                  )}
                >
                  <Store className="size-4" />
                  <span className="line-clamp-1">{b.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {current && (
        <div className="hidden md:block px-3 flex-1 overflow-y-auto">
          <ul className="space-y-1 mt-2">
            <NavItem
              href={`/admin/${current.slug}`}
              active={pathname === `/admin/${current.slug}`}
              icon={<Home className="size-4" />}
              label="Dashboard"
            />
            <NavItem
              href={`/admin/${current.slug}/pedidos`}
              active={pathname.startsWith(`/admin/${current.slug}/pedidos`)}
              icon={<ListOrdered className="size-4" />}
              label="Pedidos"
            />
            <NavItem
              href={`/admin/${current.slug}/menu`}
              active={pathname.startsWith(`/admin/${current.slug}/menu`)}
              icon={<ShoppingBag className="size-4" />}
              label="Menú"
            />
            <NavItem
              href={`/admin/${current.slug}/ingresos`}
              active={pathname.startsWith(`/admin/${current.slug}/ingresos`)}
              icon={<Wallet className="size-4" />}
              label="Ingresos"
            />
            <NavItem
              href={`/admin/${current.slug}/configuracion`}
              active={pathname.startsWith(`/admin/${current.slug}/configuracion`)}
              icon={<User className="size-4" />}
              label="Comercio"
            />
          </ul>
        </div>
      )}
    </nav>
  );
}

function NavItem({
  href,
  active,
  icon,
  label,
}: {
  href: string;
  active: boolean;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <li>
      <Link
        href={href}
        className={cn(
          "flex items-center gap-2 px-3 py-2 rounded-lg text-body-sm",
          active
            ? "bg-primary text-on-primary font-semibold"
            : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface",
        )}
      >
        {icon}
        {label}
      </Link>
    </li>
  );
}
