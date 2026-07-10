"use server";

import { cookies } from "next/headers";
import { CITY_COOKIE } from "./city";

export async function setCityAction(slug: string) {
  const jar = await cookies();
  jar.set(CITY_COOKIE, slug, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
}
