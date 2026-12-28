"use server";

import { cookies } from "next/headers";
import { SESSION_COOKIE } from "./session";

export async function actionLogout(): Promise<{ ok: true }> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  return { ok: true };
}
