"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createBusinessAction } from "@/app/admin-piki/actions";

type Category = { id: string; slug: string; name: string };
type City = { id: string; slug: string; name: string };

export function CreateBusinessForm({ categories, cities }: { categories: Category[]; cities: City[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [form, setForm] = useState({
    email: "",
    password: "",
    fullName: "",
    businessName: "",
    phone: "",
    categorySlug: categories[0]?.slug ?? "comida",
    citySlug: cities[0]?.slug ?? "obera",
    street: "",
    number: "",
    neighborhood: "",
    description: "",
  });

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((v) => ({ ...v, [k]: e.target.value }));

  const submit = () => {
    if (!form.email || !form.password || !form.fullName || !form.businessName || !form.phone || !form.street) {
      toast.error("Completá los campos obligatorios.");
      return;
    }
    if (form.password.length < 8) {
      toast.error("La contraseña debe tener al menos 8 caracteres.");
      return;
    }
    startTransition(async () => {
      const result = await createBusinessAction({
        email: form.email.trim(),
        password: form.password,
        fullName: form.fullName.trim(),
        businessName: form.businessName.trim(),
        phone: form.phone.trim(),
        categorySlug: form.categorySlug,
        citySlug: form.citySlug,
        street: form.street.trim(),
        number: form.number.trim() || undefined,
        neighborhood: form.neighborhood.trim() || undefined,
        description: form.description.trim() || undefined,
      });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      if ("warning" in result) {
        toast.warning(result.warning);
      } else {
        toast.success("Comercio creado y activado con tarifa bonificada (10%).");
      }
      router.push("/admin-piki");
      router.refresh();
    });
  };

  return (
    <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-card space-y-5 max-w-xl">

      <section className="space-y-4">
        <h2 className="text-title-md font-semibold text-on-surface-variant border-b border-outline-variant/30 pb-2">
          Acceso del responsable
        </h2>
        <F label="Nombre completo *">
          <input className="input" type="text" value={form.fullName} onChange={set("fullName")}
            placeholder="Juan García" autoComplete="off" />
        </F>
        <F label="Email *">
          <input className="input" type="email" value={form.email} onChange={set("email")}
            placeholder="comercio@ejemplo.com" autoComplete="off" />
        </F>
        <F label="Contraseña *" hint="Mínimo 8 caracteres. El comercio puede cambiarla después.">
          <input className="input" type="password" value={form.password} onChange={set("password")}
            placeholder="Contraseña inicial" autoComplete="new-password" />
        </F>
      </section>

      <section className="space-y-4">
        <h2 className="text-title-md font-semibold text-on-surface-variant border-b border-outline-variant/30 pb-2">
          Datos del comercio
        </h2>
        <F label="Nombre del comercio *">
          <input className="input" type="text" value={form.businessName} onChange={set("businessName")}
            placeholder="Pizza x Metro Oberá" />
        </F>
        <F label="Teléfono *">
          <input className="input" type="tel" value={form.phone} onChange={set("phone")}
            placeholder="+54 9 3755 ..." />
        </F>
        <F label="Categoría *">
          <select className="input" value={form.categorySlug} onChange={set("categorySlug")}>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>{c.name}</option>
            ))}
          </select>
        </F>
        <F label="Ciudad *">
          <select className="input" value={form.citySlug} onChange={set("citySlug")}>
            {cities.map((c) => (
              <option key={c.slug} value={c.slug}>{c.name}</option>
            ))}
          </select>
        </F>
        <div className="grid grid-cols-2 gap-3">
          <F label="Calle *">
            <input className="input" type="text" value={form.street} onChange={set("street")}
              placeholder="Av. Sarmiento" />
          </F>
          <F label="Número">
            <input className="input" type="text" value={form.number} onChange={set("number")}
              placeholder="1234" />
          </F>
        </div>
        <F label="Barrio">
          <input className="input" type="text" value={form.neighborhood} onChange={set("neighborhood")}
            placeholder="Centro" />
        </F>
        <F label="Descripción (opcional)">
          <textarea className="input resize-none" rows={2} value={form.description}
            onChange={set("description")} placeholder="Breve descripción del comercio..." />
        </F>
      </section>

      <p className="text-label-md text-on-surface-variant bg-surface-container px-3 py-2 rounded-lg">
        La ubicación en el mapa se ajusta desde el panel del comercio una vez creado.
      </p>

      <button
        type="button"
        onClick={submit}
        disabled={pending}
        className="w-full bg-primary text-on-primary font-bold py-3 rounded-full disabled:opacity-60"
      >
        {pending ? "Creando…" : "Crear comercio"}
      </button>

      <style>{`
        .input {
          width: 100%;
          background: var(--md-sys-color-surface-container-low, #f5f5f5);
          border: 1px solid color-mix(in oklab, currentColor 25%, transparent);
          border-radius: 12px;
          padding: 0.5rem 0.75rem;
          font-size: 0.95rem;
        }
        .input:focus { outline: none; border-color: var(--md-sys-color-primary, #f97316); }
      `}</style>
    </div>
  );
}

function F({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-label-md text-on-surface-variant block mb-1">{label}</span>
      {children}
      {hint && <span className="text-label-md text-on-surface-variant block mt-1">{hint}</span>}
    </label>
  );
}
