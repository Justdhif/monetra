import Link from "next/link";
import {
  archiveCategoryAction,
  restoreCategoryAction,
} from "@/app/(app)/actions";
import { CategoryForm } from "@/components/custom-ui/financial/category-form";
import { FinanceActionForm } from "@/components/custom-ui/feedback/finance-action-form";
import { FinanceEmptyState } from "@/components/custom-ui/feedback/finance-empty-state";
import { MobilePageHeaderPortal } from "@/components/custom-ui/app-shell/mobile-page-header-portal";
import { PreferencesForm } from "@/components/custom-ui/financial/preferences-form";
import { WhatsAppConnectionCard } from "@/components/custom-ui/profile/whatsapp-connection-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tags } from "lucide-react";
import type {
  getCategoriesIncludingArchived,
  getUserProfile,
} from "@/infrastructure/database/repositories/finance-repository";

type Categories = Awaited<ReturnType<typeof getCategoriesIncludingArchived>>;
type Profile = Awaited<ReturnType<typeof getUserProfile>>;
type WhatsAppConnection = { waIdSuffix: string } | null;

export function ProfileView({
  categories,
  profile,
  whatsappConfigured,
  whatsappConnection,
}: {
  categories: Categories;
  profile: Profile;
  whatsappConfigured: boolean;
  whatsappConnection: WhatsAppConnection;
}) {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-24 pt-4 sm:px-7 lg:px-10 lg:pb-10 lg:pt-10">
      <MobilePageHeaderPortal
        description="Manage your profile and preferences"
        icon="profile"
        title="Profile"
      />
      <header className="hidden lg:block">
        <p className="text-sm text-muted-foreground">
          Manage your profile and preferences
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
          Profile
        </h1>
      </header>

      <section
        aria-labelledby="preferences-heading"
        className="mt-0 rounded-2xl border border-border bg-surface p-5 sm:p-7 lg:mt-7"
      >
        <h2 className="mb-1 text-lg font-semibold" id="preferences-heading">
          Profile and preferences
        </h2>
        <p className="mb-5 text-sm text-muted-foreground">
          Currency preferences do not convert existing account balances.
        </p>
        <PreferencesForm
          defaultCurrency={profile?.defaultCurrency ?? "IDR"}
          displayName={profile?.displayName ?? ""}
          theme={profile?.theme ?? "system"}
          timezone={profile?.timezone ?? "Asia/Jakarta"}
        />
      </section>

      <WhatsAppConnectionCard
        configured={whatsappConfigured}
        connection={whatsappConnection}
      />

      <section
        aria-labelledby="categories-heading"
        className="mt-6 rounded-2xl border border-border bg-surface p-5 sm:p-7"
      >
        <h2 className="text-lg font-semibold" id="categories-heading">
          Categories
        </h2>
        <p className="mb-5 mt-1 text-sm text-muted-foreground">
          Archived categories remain attached to historical transactions.
        </p>
        <CategoryForm />
        {categories.length ? (
          <ul className="mt-6 divide-y divide-border">
            {categories.map((category) => (
              <li
                className="flex min-h-14 items-center justify-between gap-4 py-2"
                key={category.id}
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">
                    {category.name}
                    {category.isSystem ? (
                      <span className="ml-2 text-xs font-normal text-muted-foreground">
                        Default
                      </span>
                    ) : null}
                  </span>
                  <span className="text-xs capitalize text-muted-foreground">
                    {category.type}
                    {category.isArchived ? " · Archived" : ""}
                  </span>
                </span>
                <div className="flex shrink-0 items-center gap-2">
                  {!category.isArchived && !category.isSystem ? (
                    <details className="relative">
                      <summary className="flex min-h-9 cursor-pointer list-none items-center rounded-lg border border-border px-3 text-sm font-medium hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                        Edit
                      </summary>
                      <div className="absolute right-0 z-10 mt-2 w-[min(88vw,520px)] rounded-2xl border border-border bg-popover p-4 shadow-lg">
                        <CategoryForm category={category} />
                      </div>
                    </details>
                  ) : null}
                  {category.isArchived ? (
                    <FinanceActionForm action={restoreCategoryAction}>
                      <Input name="categoryId" type="hidden" value={category.id} />
                      <Button className="min-h-9" type="submit" variant="outline">
                        Restore
                      </Button>
                    </FinanceActionForm>
                  ) : (
                    <FinanceActionForm action={archiveCategoryAction}>
                      <Input name="categoryId" type="hidden" value={category.id} />
                      <Button
                        className="min-h-9"
                        disabled={category.isSystem}
                        title={
                          category.isSystem
                            ? "Default categories are kept available."
                            : `Archive ${category.name}`
                        }
                        type="submit"
                        variant="outline"
                      >
                        Archive
                      </Button>
                    </FinanceActionForm>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <FinanceEmptyState
            className="mt-6"
            description="Add a category above to classify your financial activity."
            headingLevel={3}
            icon={Tags}
            title="No categories yet"
          />
        )}
      </section>

      <section
        aria-labelledby="data-management-heading"
        className="mt-6 rounded-2xl border border-border bg-surface p-5 sm:p-7"
      >
        <h2 className="text-lg font-semibold" id="data-management-heading">
          Data management
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Export your financial history or download a full JSON backup.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            className="inline-flex min-h-10 items-center rounded-lg border border-border px-4 text-sm font-medium hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-ring"
            href="/reports/export"
          >
            Export transactions (CSV)
          </Link>
          <Link
            className="inline-flex min-h-10 items-center rounded-lg border border-border px-4 text-sm font-medium hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-ring"
            href="/reports"
          >
            Monthly report
          </Link>
          <a
            className="inline-flex min-h-10 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-ring"
            download
            href="/api/backup"
          >
            Backup data (JSON)
          </a>
        </div>
      </section>
    </main>
  );
}
