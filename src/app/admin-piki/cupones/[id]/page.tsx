import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminClient } from "@/lib/supabase/admin";
import { CouponForm, type CouponFormValues } from "../coupon-form";

export default async function CouponEditPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  const isNew = id === "nuevo";

  let initial: CouponFormValues = {
    code: "",
    description: "",
    type: "percentage",
    value: 10,
    min_order_amount: null,
    max_discount: null,
    max_uses: null,
    max_uses_per_user: 1,
    valid_from: new Date().toISOString().slice(0, 16),
    valid_until: null,
    is_active: true,
  };
  let couponId: string | undefined;
  let usesCount = 0;

  if (!isNew) {
    const supabase = getAdminClient();
    const { data } = await supabase
      .from("coupons")
      .select(
        "id, code, description, type, value, min_order_amount, max_discount, max_uses, max_uses_per_user, uses_count, valid_from, valid_until, is_active",
      )
      .eq("id", id)
      .maybeSingle();
    if (!data) notFound();
    couponId = data.id;
    usesCount = data.uses_count;
    const toLocal = (iso: string | null) =>
      iso ? new Date(iso).toISOString().slice(0, 16) : null;
    initial = {
      code: data.code,
      description: data.description ?? "",
      type: data.type,
      value: Number(data.value),
      min_order_amount:
        data.min_order_amount !== null ? Number(data.min_order_amount) : null,
      max_discount:
        data.max_discount !== null ? Number(data.max_discount) : null,
      max_uses: data.max_uses,
      max_uses_per_user: data.max_uses_per_user ?? 1,
      valid_from: toLocal(data.valid_from) ?? "",
      valid_until: toLocal(data.valid_until),
      is_active: data.is_active,
    };
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center gap-3">
        <Link
          href="/admin-piki/cupones"
          className="text-body-sm font-semibold text-primary"
        >
          ← Volver
        </Link>
      </div>
      <header>
        <h1 className="text-headline-lg font-bold">
          {isNew ? "Nuevo cupón" : `Editar ${initial.code}`}
        </h1>
        {!isNew && (
          <p className="text-body-sm text-on-surface-variant">
            Usado {usesCount} {usesCount === 1 ? "vez" : "veces"}.
          </p>
        )}
      </header>
      <CouponForm initial={initial} couponId={couponId} usesCount={usesCount} />
    </div>
  );
}
