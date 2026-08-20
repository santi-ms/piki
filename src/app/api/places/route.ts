import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { placesAutocomplete, placeDetails } from "@/lib/places";
import { rateLimit } from "@/lib/rate-limit";

// Proxy del autocompletado de Google. Existe para que la clave no salga del
// servidor: si la mandáramos al navegador, cualquiera podría copiarla y gastar
// nuestra cuota de facturación. La restricción por referrer que sugiere Google
// para claves de browser se falsea con un header.
//
// Pide sesión iniciada por lo mismo: no es un endpoint público de búsqueda de
// direcciones. Lo usan el checkout y las direcciones del cliente, y el alta y
// la configuración del comercio para ubicar el local.
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  // Cada llamada a Google se factura, y registrarse es libre: sin tope,
  // cualquiera crea una cuenta y en un bucle quema la cuota del mes. 60 por
  // usuario cada 5 minutos es holgado para escribir una dirección con
  // correcciones —el autocompletado dispara una por tecleo, con debounce— y
  // corta el bucle.
  const rl = await rateLimit("places", 60, 300, user.id);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Demasiadas búsquedas seguidas. Esperá un momento." },
      { status: 429 },
    );
  }

  let body: {
    action?: string;
    input?: string;
    placeId?: string;
    sessionToken?: string;
    lat?: number;
    lng?: number;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body inválido" }, { status: 400 });
  }

  const sessionToken = String(body.sessionToken ?? "").slice(0, 100);
  if (!sessionToken) {
    return NextResponse.json({ error: "Falta sessionToken" }, { status: 400 });
  }

  try {
    if (body.action === "details") {
      const placeId = String(body.placeId ?? "");
      if (!placeId) {
        return NextResponse.json({ error: "Falta placeId" }, { status: 400 });
      }
      const place = await placeDetails(placeId, sessionToken);
      return NextResponse.json({ place });
    }

    const input = String(body.input ?? "").trim();
    // Menos de 3 caracteres son sugerencias inútiles que igual se facturan.
    if (input.length < 3) return NextResponse.json({ suggestions: [] });

    const lat = Number(body.lat);
    const lng = Number(body.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return NextResponse.json({ error: "Falta el centro" }, { status: 400 });
    }

    const suggestions = await placesAutocomplete(input, { lat, lng }, sessionToken);
    return NextResponse.json({ suggestions });
  } catch (err) {
    // El detalle del error de Google (clave inválida, API sin habilitar, cuota
    // agotada) va al log del servidor y no al cliente.
    console.error("[api/places]", err);
    return NextResponse.json(
      { error: "No pudimos buscar la dirección" },
      { status: 502 },
    );
  }
}
