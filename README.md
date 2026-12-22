# Monetra

Monetra is a Next.js App Router project using TypeScript, Tailwind CSS, shadcn/ui, Neon PostgreSQL, Drizzle ORM, Better Auth, and an installable PWA shell.

## Requirements

- Node.js 20.9 or newer
- A Neon PostgreSQL database for authentication and server-side data

## Local setup

1. Install dependencies:

   ```powershell
   npm install
   ```

2. Create a local environment file:

   ```powershell
   Copy-Item .env.example .env.local
   ```

3. Set `DATABASE_URL` to your Neon connection string. Replace `BETTER_AUTH_SECRET` with a randomly generated secret of at least 32 characters, then set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` from a Google OAuth web client. Keep `.env.local` private.

4. In Google Cloud Console, add `http://localhost:3000/api/auth/callback/google` as an authorized redirect URI. Use `https://your-domain/api/auth/callback/google` for production.

5. Generate the initial Drizzle migration, review the SQL under `drizzle/`, and apply it:

   ```powershell
   npm run db:generate
   npm run db:migrate
   ```

6. Start the development server:

   ```powershell
   npm run dev
   ```

The home page is available at `http://localhost:3000`; Google sign-in is at `http://localhost:3000/login`; the health endpoint is `http://localhost:3000/api/health`.

## WhatsApp Cloud API

Monetra can receive transaction commands through the official WhatsApp Cloud API. Configure the Meta app, webhook, and server-only environment variables by following the [WhatsApp Cloud API setup guide](./docs/whatsapp-cloud-api-setup.md). The bot supports income and expense drafts and always requires an explicit confirmation before saving.

## PWA and offline behavior

The app exposes a web manifest and registers a service worker. It caches the generic offline page and static, same-origin assets only. It does not cache API responses, authenticated pages, or private financial information. Offline transaction writes and private-data caching are intentionally not enabled.

Service workers require HTTPS in production; browsers allow them on `localhost` during development.

## Quality checks

```powershell
npm test
npm run lint
npm run typecheck
npm run build
```
