import "server-only";

// Autocompletado de direcciones contra Google Places (New).
//
// Reemplaza al geocoding contra Nominatim, que adivinaba la ubicación a partir
// del texto escrito. Nominatim no interpola alturas: si el número no está
// mapeado —en Oberá, la mayoría— devolvía el punto genérico de la calle y eso
// se guardaba como si fuera la casa del cliente. El 01/08 un repartidor externo
// terminó a cuadras del cliente por eso ("Código 838 1299": la altura no
// existe en OSM, quedó el centro de la calle a 5 km del comercio).
//
// Google sí interpola, así que devuelve un punto a nivel de puerta, y además
// el cliente elige de una lista en vez de escribir libre: no puede tipear una
// dirección que no existe.
//
// La clave vive SOLO en el servidor (GOOGLE_MAPS_API_KEY, sin NEXT_PUBLIC_) y
// el navegador habla con /api/places. Si la expusiéramos al browser habría que
// restringirla por referrer, que igual es burlable: cualquiera podría gastar
// la cuota contra nuestra cuenta de facturación.

const AUTOCOMPLETE_URL = "https://places.googleapis.com/v1/places:autocomplete";
const DETAILS_URL = "https://places.googleapis.com/v1/places";

// Radio alrededor del centro de la ciudad. Google acepta hasta 50 km; 30 km
// cubre Oberá y su periferia sin dejar que aparezcan calles de Posadas.
const RADIUS_M = 30_000;

export type PlaceSuggestion = {
  placeId: string;
  text: string;
};

export type PlaceLocation = {
  lat: number;
  lng: number;
  formattedAddress: string;
  street: string | null;
  number: string | null;
  neighborhood: string | null;
};

function apiKey(): string {
  const k = process.env.GOOGLE_MAPS_API_KEY;
  if (!k) throw new Error("Falta GOOGLE_MAPS_API_KEY");
  return k;
}

export async function placesAutocomplete(
  input: string,
  center: { lat: number; lng: number },
  sessionToken: string,
): Promise<PlaceSuggestion[]> {
  const res = await fetch(AUTOCOMPLETE_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey(),
      // Sin FieldMask Google cobra el SKU completo. Pedimos sólo lo que se
      // muestra en la lista.
      "X-Goog-FieldMask":
        "suggestions.placePrediction.placeId,suggestions.placePrediction.text.text",
    },
    body: JSON.stringify({
      input,
      sessionToken,
      includedRegionCodes: ["ar"],
      // locationRestriction (no Bias): fuera del círculo directamente no
      // devuelve nada. Un cliente de Oberá no tiene por qué ver una calle de
      // Buenos Aires con el mismo nombre.
      locationRestriction: {
        circle: {
          center: { latitude: center.lat, longitude: center.lng },
          radius: RADIUS_M,
        },
      },
    }),
    // Las sugerencias cambian con cada tecla: cachearlas no sirve de nada.
    cache: "no-store",
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Places autocomplete ${res.status}: ${detail.slice(0, 300)}`);
  }

  const data = (await res.json()) as {
    suggestions?: Array<{
      placePrediction?: { placeId?: string; text?: { text?: string } };
    }>;
  };

  return (data.suggestions ?? [])
    .map((s) => s.placePrediction)
    .filter((p): p is { placeId: string; text: { text: string } } =>
      Boolean(p?.placeId && p?.text?.text),
    )
    .map((p) => ({ placeId: p.placeId, text: p.text.text }));
}

function component(
  comps: Array<{ types?: string[]; longText?: string }> | undefined,
  type: string,
): string | null {
  return comps?.find((c) => c.types?.includes(type))?.longText ?? null;
}

export async function placeDetails(
  placeId: string,
  sessionToken: string,
): Promise<PlaceLocation> {
  const url = new URL(`${DETAILS_URL}/${encodeURIComponent(placeId)}`);
  // El sessionToken cierra la sesión de autocompletado: sin esto, Google
  // factura cada tecla como una búsqueda suelta en vez de una sola sesión.
  url.searchParams.set("sessionToken", sessionToken);

  const res = await fetch(url, {
    headers: {
      "X-Goog-Api-Key": apiKey(),
      "X-Goog-FieldMask": "location,formattedAddress,addressComponents",
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Places details ${res.status}: ${detail.slice(0, 300)}`);
  }

  const data = (await res.json()) as {
    location?: { latitude?: number; longitude?: number };
    formattedAddress?: string;
    addressComponents?: Array<{ types?: string[]; longText?: string }>;
  };

  const lat = data.location?.latitude;
  const lng = data.location?.longitude;
  if (typeof lat !== "number" || typeof lng !== "number") {
    throw new Error("Places details sin coordenadas");
  }

  return {
    lat,
    lng,
    formattedAddress: data.formattedAddress ?? "",
    street: component(data.addressComponents, "route"),
    number: component(data.addressComponents, "street_number"),
    neighborhood:
      component(data.addressComponents, "sublocality") ??
      component(data.addressComponents, "neighborhood"),
  };
}
