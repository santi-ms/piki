// Bounding box (~30km) alrededor del centro de una ciudad. Acota el mapa
// interactivo (LocationPicker) para que el pin no se pueda arrastrar a otra
// ciudad o provincia. Las sugerencias de dirección las acota aparte
// lib/places.ts, con su propio radio contra Google.
export function cityBounds(
  lat: number,
  lng: number,
): [[number, number], [number, number]] {
  return [
    [lat - 0.2, lng - 0.3], // south-west
    [lat + 0.2, lng + 0.3], // north-east
  ];
}
