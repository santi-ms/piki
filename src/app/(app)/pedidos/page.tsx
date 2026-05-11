import { ListOrdered } from "@/components/icons";

export default function PedidosPage() {
  return (
    <div className="px-4 md:px-12 py-12 max-w-2xl mx-auto text-center">
      <div className="size-20 mx-auto rounded-full bg-surface-container-high flex items-center justify-center mb-4">
        <ListOrdered className="size-9 text-on-surface-variant" />
      </div>
      <h1 className="text-headline-lg font-bold text-on-surface mb-2">
        Tus pedidos
      </h1>
      <p className="text-body-md text-on-surface-variant">
        Cuando confirmes tu primer pedido, lo vas a ver acá.
      </p>
    </div>
  );
}
