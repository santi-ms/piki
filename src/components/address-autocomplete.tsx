"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PlaceLocation, PlaceSuggestion } from "@/lib/places";

// Buscador de direcciones con sugerencias de Google. El cliente elige de una
// lista en vez de escribir libre, así que no puede tipear una calle que no
// existe ni una altura que el mapa no conoce.
//
// El sessionToken agrupa todas las teclas de una búsqueda con el Place Details
// final: Google factura eso como UNA sesión en vez de una llamada por letra. Se
// renueva después de cada selección, que es donde termina la sesión.
function newSessionToken(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : String(Date.now()) + Math.random().toString(36).slice(2);
}

export function AddressAutocomplete({
  center,
  onPick,
  placeholder = "Escribí tu calle y altura",
  initialValue = "",
  label = "Dirección",
}: {
  center: { lat: number; lng: number };
  onPick: (place: PlaceLocation) => void;
  placeholder?: string;
  initialValue?: string;
  label?: string;
}) {
  const [query, setQuery] = useState(initialValue);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sessionToken = useRef(newSessionToken());
  // Cuando el texto cambia porque el cliente eligió una sugerencia no hay que
  // volver a buscar: sin esto, seleccionar disparaba una búsqueda nueva y la
  // lista se reabría sola encima del mapa.
  const skipNextSearch = useRef(false);

  useEffect(() => {
    if (skipNextSearch.current) {
      skipNextSearch.current = false;
      return;
    }
    // Con menos de 3 letras no se busca. La lista se limpia en el onChange y no
    // acá: limpiar estado sincrónicamente dentro de un efecto encadena renders
    // (y es lo que marca react-hooks/set-state-in-effect).
    const q = query.trim();
    if (q.length < 3) return;
    let cancelled = false;
    // 350ms: suficiente para no pedir por cada tecla, poco para que la lista
    // no se sienta trabada.
    const t = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/places", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "autocomplete",
            input: q,
            sessionToken: sessionToken.current,
            lat: center.lat,
            lng: center.lng,
          }),
        });
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setError(data?.error ?? "No pudimos buscar la dirección");
          setSuggestions([]);
          return;
        }
        setSuggestions(data.suggestions ?? []);
        setOpen(true);
      } catch {
        if (!cancelled) setError("No pudimos buscar la dirección");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [query, center.lat, center.lng]);

  const pick = useCallback(
    async (s: PlaceSuggestion) => {
      setOpen(false);
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/places", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "details",
            placeId: s.placeId,
            sessionToken: sessionToken.current,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data?.error ?? "No pudimos usar esa dirección");
          return;
        }
        skipNextSearch.current = true;
        setQuery(s.text);
        setSuggestions([]);
        // La sesión de facturación terminó con este Details.
        sessionToken.current = newSessionToken();
        onPick(data.place as PlaceLocation);
      } catch {
        setError("No pudimos usar esa dirección");
      } finally {
        setLoading(false);
      }
    },
    [onPick],
  );

  return (
    <div className="relative">
      <label className="block">
        <span className="text-label-md text-on-surface-variant">{label}</span>
        <input
          type="text"
          value={query}
          onChange={(e) => {
            const v = e.target.value;
            setQuery(v);
            // Borrar la calle deja la lista vieja en pantalla si no se limpia
            // acá — y hacerlo en el efecto encadena renders.
            if (v.trim().length < 3) {
              setSuggestions([]);
              setError(null);
              setOpen(false);
            }
          }}
          onFocus={() => suggestions.length > 0 && setOpen(true)}
          // Sin el delay, el blur cierra la lista antes de que el click en una
          // sugerencia llegue a registrarse.
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder={placeholder}
          autoComplete="off"
          className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2.5 text-body-md"
        />
      </label>

      {loading && (
        <p className="text-label-md text-on-surface-variant mt-1">Buscando…</p>
      )}
      {error && (
        <p className="text-label-md text-on-error-container mt-1">{error}</p>
      )}

      {open && suggestions.length > 0 && (
        <ul className="absolute z-20 left-0 right-0 mt-1 bg-surface-container-lowest border border-outline-variant/60 rounded-xl shadow-card overflow-hidden">
          {suggestions.map((s) => (
            <li key={s.placeId}>
              <button
                type="button"
                // onMouseDown y no onClick: el blur del input dispara antes que
                // el click y la lista ya no está para recibirlo.
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(s);
                }}
                className="w-full text-left px-3 py-2.5 text-body-sm hover:bg-surface-container border-b border-outline-variant/30 last:border-0"
              >
                {s.text}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
