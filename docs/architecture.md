# Architecture

Monetra menggunakan pendekatan Clean Architecture untuk memisahkan presentation, application logic, domain rules, dan infrastructure.

## Dependency Flow

```mermaid
flowchart TD
    UI[Presentation]
    ADAPTER[Server Actions / Route Handlers]
    APP[Application]
    DOMAIN[Domain]
    INFRA[Infrastructure]
    DB[(Neon PostgreSQL)]

    UI --> ADAPTER
    ADAPTER --> APP
    APP --> DOMAIN
    APP --> INFRA
    INFRA --> DB
```

## Project Structure

```text
src/
├── app/                 Next.js App Router, layouts, pages, API routes
├── components/
│   ├── ui/              shadcn/ui primitives
│   ├── custom-ui/       Komponen khusus Monetra
│   └── views/           View page-level
├── config/              Environment parsing
├── infrastructure/
│   ├── auth/            Neon Auth/Better Auth integration
│   ├── database/        Drizzle client, schemas, repositories
│   ├── storage/         Object storage integration
│   └── whatsapp/        WhatsApp webhook and command service
└── lib/                 Shared domain utilities and validators
```

## Layer Responsibilities

| Layer | Responsibility |
| --- | --- |
| Presentation | Rendering, interaksi, loading, empty, dan error state |
| Interface adapters | Server Actions, Route Handlers, validators, dan auth guards |
| Application | Orkestrasi use case dan koordinasi data |
| Domain | Aturan finansial, nilai, dan kalkulasi |
| Infrastructure | Database, auth, storage, dan external API |

## Implementation Rules

- UI tidak boleh menjadi sumber aturan finansial.
- Database query harus melewati repository atau abstraction yang sesuai.
- Mutasi finansial harus atomic dan memvalidasi kepemilikan data.
- Nominal menggunakan representasi decimal yang aman.
- Page components sebaiknya hanya merender view yang sesuai.
- Komponen base shadcn/ui berada di `components/ui`.
- Loading skeleton Monetra dibuat di `components/custom-ui/skeletons/`.

Dokumentasi detail tersedia di [Technical Specification](../.agents/technical-spec.md) dan [Design System](../.agents/deisgn.md).
