import { Download, Filter, Search } from "lucide-react";
import Link from "next/link";
import { CustomSelect } from "@/components/custom-ui/financial/custom-select";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  RadioGroup,
  RadioGroupItem,
} from "@/components/ui/radio-group";
import type {
  getAccounts,
  getCategories,
} from "@/infrastructure/database/repositories/finance-repository";

type AccountList = Awaited<ReturnType<typeof getAccounts>>;
type CategoryList = Awaited<ReturnType<typeof getCategories>>;

const typeOptions = [
  { value: "all", label: "All types" },
  { value: "income", label: "Income" },
  { value: "expense", label: "Expense" },
  { value: "transfer", label: "Transfer" },
  { value: "adjustment", label: "Adjustment" },
];

const sortOptions = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "amount_desc", label: "Amount: high to low" },
  { value: "amount_asc", label: "Amount: low to high" },
];

type TransactionFilterValues = {
  selectedDate: string;
  query: string;
  type: string;
  accountId: string;
  categoryId: string;
  sort: string;
  accounts: AccountList;
  categories: CategoryList;
};

function getExportHref({
  selectedDate,
  query,
  type,
  accountId,
  categoryId,
  sort,
}: TransactionFilterValues) {
  const params = new URLSearchParams({
    start: selectedDate,
    end: selectedDate,
  });
  if (query) params.set("q", query);
  if (type) params.set("type", type);
  if (accountId) params.set("account", accountId);
  if (categoryId) params.set("category", categoryId);
  if (sort !== "newest") params.set("sort", sort);
  return `/reports/export?${params.toString()}`;
}

function getAccountOptions(accounts: AccountList) {
  return [
    { value: "all", label: "All accounts" },
    ...accounts.map((account) => ({
      value: account.id,
      label: account.name,
    })),
  ];
}

function getCategoryOptions(categories: CategoryList) {
  return [
    { value: "all", label: "All categories" },
    ...categories.map((category) => ({
      value: category.id,
      label: category.name,
    })),
  ];
}

function FilterRadios({
  groupId,
  name,
  label,
  value,
  options,
}: {
  groupId: string;
  name: string;
  label: string;
  value: string;
  options: { value: string; label: string }[];
}) {
  return (
    <RadioGroup
      aria-label={label}
      className="gap-1"
      defaultValue={value}
      name={name}
    >
      {options.map((option) => {
        const optionId = `${groupId}-${option.value}`;

        return (
          <Label
            className="flex min-h-9 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-muted"
            htmlFor={optionId}
            key={option.value}
          >
            <RadioGroupItem id={optionId} value={option.value} />
            <span>{option.label}</span>
          </Label>
        );
      })}
    </RadioGroup>
  );
}

export function DesktopTransactionFilters({
  selectedDate,
  query,
  type,
  accountId,
  categoryId,
  sort,
  accounts,
  categories,
}: TransactionFilterValues) {
  return (
    <aside className="hidden h-fit rounded-2xl border border-border bg-surface p-5 lg:sticky lg:top-6 lg:block">
      <h2 className="text-lg font-semibold">Filters</h2>
      <form action="/transactions" className="mt-5 space-y-4" method="get">
        <Input name="date" type="hidden" value={selectedDate} />
        <div className="space-y-2">
          <Label htmlFor="transaction-search">Search</Label>
          <Input
            className="min-h-11 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            defaultValue={query}
            id="transaction-search"
            name="q"
            placeholder="Search activity"
            type="search"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="transaction-type">Type</Label>
          <CustomSelect
            aria-label="Filter by transaction type"
            className="min-h-11"
            defaultValue={type || "all"}
            id="transaction-type"
            name="type"
            options={typeOptions}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="transaction-account">Account</Label>
          <CustomSelect
            aria-label="Filter by account"
            className="min-h-11"
            defaultValue={accountId || "all"}
            id="transaction-account"
            name="account"
            options={getAccountOptions(accounts)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="transaction-category">Category</Label>
          <CustomSelect
            aria-label="Filter by category"
            className="min-h-11"
            defaultValue={categoryId || "all"}
            id="transaction-category"
            name="category"
            options={getCategoryOptions(categories)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="transaction-sort">Sort</Label>
          <CustomSelect
            aria-label="Sort transactions"
            className="min-h-11"
            defaultValue={sort}
            id="transaction-sort"
            name="sort"
            options={sortOptions}
          />
        </div>
        <div className="flex flex-col gap-2 pt-1">
          <Button className="w-full" type="submit">
            Apply filters
          </Button>
          <Link
            className={buttonVariants({
              className: "w-full gap-2",
              variant: "outline",
            })}
            href={getExportHref({
              selectedDate,
              query,
              type,
              accountId,
              categoryId,
              sort,
              accounts,
              categories,
            })}
          >
            <Download aria-hidden="true" />
            Export this day
          </Link>
          <Link
            className={buttonVariants({ className: "w-full", variant: "ghost" })}
            href={`/transactions?date=${selectedDate}`}
          >
            Clear filters
          </Link>
        </div>
      </form>
    </aside>
  );
}

export function MobileTransactionControls({
  selectedDate,
  query,
  type,
  accountId,
  categoryId,
  sort,
  accounts,
  categories,
}: TransactionFilterValues) {
  return (
    <div className="mb-5 flex items-center gap-2 lg:hidden">
      <form
        action="/transactions"
        className="flex min-w-0 flex-1 items-center gap-2"
        method="get"
      >
        <Input name="date" type="hidden" value={selectedDate} />
        <Input name="type" type="hidden" value={type || "all"} />
        <Input name="account" type="hidden" value={accountId || "all"} />
        <Input name="category" type="hidden" value={categoryId || "all"} />
        <Input name="sort" type="hidden" value={sort} />
        <div className="relative min-w-0 flex-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            aria-label="Search transactions"
            className="min-h-11 w-full rounded-xl border border-input bg-background pl-9 pr-10 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            defaultValue={query}
            name="q"
            placeholder="Search transactions"
            type="search"
          />
          <Button
            aria-label="Submit transaction search"
            className="absolute right-1 top-1/2 -translate-y-1/2"
            size="icon"
            type="submit"
            variant="ghost"
          >
            <Search aria-hidden="true" />
          </Button>
        </div>
      </form>

      <Link
        aria-label="Export this day"
        className={buttonVariants({ size: "icon-lg", variant: "outline" })}
        href={getExportHref({
          selectedDate,
          query,
          type,
          accountId,
          categoryId,
          sort,
          accounts,
          categories,
        })}
        title="Export this day"
      >
        <Download aria-hidden="true" />
      </Link>

      <Popover>
        <PopoverTrigger
          render={
            <Button
              aria-label="Open transaction filters"
              size="icon-lg"
              type="button"
              variant="outline"
            />
          }
        >
          <Filter aria-hidden="true" />
        </PopoverTrigger>
        <PopoverContent align="end" className="max-h-96 w-72 overflow-y-auto">
          <PopoverTitle>Filters</PopoverTitle>
          <form action="/transactions" className="space-y-4" method="get">
            <Input name="date" type="hidden" value={selectedDate} />
            <Input name="q" type="hidden" value={query} />
            <Accordion
              className="divide-y divide-border"
              keepMounted
              multiple
            >
              <AccordionItem value="type">
                <AccordionTrigger>Type</AccordionTrigger>
                <AccordionContent>
                  <FilterRadios
                    groupId="mobile-transaction-type"
                    label="Type"
                    name="type"
                    options={typeOptions}
                    value={type || "all"}
                  />
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="account">
                <AccordionTrigger>Account</AccordionTrigger>
                <AccordionContent>
                  <FilterRadios
                    groupId="mobile-transaction-account"
                    label="Account"
                    name="account"
                    options={getAccountOptions(accounts)}
                    value={accountId || "all"}
                  />
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="category">
                <AccordionTrigger>Category</AccordionTrigger>
                <AccordionContent>
                  <FilterRadios
                    groupId="mobile-transaction-category"
                    label="Category"
                    name="category"
                    options={getCategoryOptions(categories)}
                    value={categoryId || "all"}
                  />
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="sort">
                <AccordionTrigger>Sort</AccordionTrigger>
                <AccordionContent>
                  <FilterRadios
                    groupId="mobile-transaction-sort"
                    label="Sort"
                    name="sort"
                    options={sortOptions}
                    value={sort}
                  />
                </AccordionContent>
              </AccordionItem>
            </Accordion>
            <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
              <Link
                className={buttonVariants({ variant: "ghost" })}
                href={`/transactions?date=${selectedDate}`}
              >
                Clear
              </Link>
              <Button type="submit">Apply filters</Button>
            </div>
          </form>
        </PopoverContent>
      </Popover>
    </div>
  );
}
