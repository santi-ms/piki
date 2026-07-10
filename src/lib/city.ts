import "server-only";
import { cookies } from "next/headers";

export const CITY_COOKIE = "piki_city";
export const DEFAULT_CITY_SLUG = "obera";

export async function getActiveCitySlug(): Promise<string | null> {
  const jar = await cookies();
  return jar.get(CITY_COOKIE)?.value ?? null;
}
