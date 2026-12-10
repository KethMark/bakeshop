import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { API_ORIGIN } from "./api-urls";

// Sends anyone without this role back to the shop
export async function requireRolePage(role: "ADMIN" | "RIDER") {
  const cookie = (await headers()).get("cookie") ?? "";

  const response = await fetch(`${API_ORIGIN}/api/auth/get-session`, {
    headers: { cookie },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Couldn't check your session");
  }

  const session: { user: { role?: string } } | null = await response.json();

  if (!session) redirect("/");
  if (session.user.role !== role) redirect("/");
}
