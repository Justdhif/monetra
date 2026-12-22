import "server-only";

import { createNeonAuth } from "@neondatabase/auth/next/server";
import { getServerEnv } from "@/config/env";

const { BETTER_AUTH_SECRET, BETTER_AUTH_URL } = getServerEnv();

export const auth = createNeonAuth({
  baseUrl: BETTER_AUTH_URL,
  cookies: {
    secret: BETTER_AUTH_SECRET,
  },
});
