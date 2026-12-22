import { auth } from "@/infrastructure/auth/better-auth";

export const { GET, POST, PUT, DELETE, PATCH } = auth.handler();
