// Bounding box (~30km) alrededor del centro de una ciudad. Usado para
// acotar tanto el mapa interactivo (LocationPicker) como las búsquedas
// de geocoding contra Nominatim, así el pin y las sugerencias de dirección
// no se van a otra ciudad o provincia.
export function cityBounds(
  lat: number,
  lng: number,
): [[number, number], [number, number]] {
  return [
    [lat - 0.2, lng - 0.3], // south-west
    [lat + 0.2, lng + 0.3], // north-east
  ];
}

// Formato viewbox de Nominatim: left,top,right,bottom (lon,lat,lon,lat).
export function cityNominatimViewbox(lat: number, lng: number): string {
  return `${lng - 0.3},${lat + 0.2},${lng + 0.3},${lat - 0.2}`;
}
