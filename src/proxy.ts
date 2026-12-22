import type { NextRequest } from "next/server";
import { auth } from "@/infrastructure/auth/better-auth";

const neonAuthMiddleware = auth.middleware({
  loginUrl: "/login",
});

export async function proxy(request: NextRequest) {
  return neonAuthMiddleware(request);
}

export const config = {
  matcher: [
    "/((?!api/auth|api/health|api/whatsapp/webhook|offline|icons|service-worker\\.js|manifest\\.webmanifest|_next/static|_next/image|favicon\\.ico).*)",
  ],
};
