import { Filter, Search } from "lucide-react";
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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { getCategories } from "@/infrastructure/database/repositories/finance-repository";

type CategoryList = Awaited<ReturnType<typeof getCategories>>;

const statusOptions = [
  { value: "all", label: "All statuses" },
  { value: "safe", label: "Safe" },
  { value: "warning", label: "Warning" },
  { value: "exceeded", label: "Exceeded" },
];

const sortOptions = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "name_asc", label: "Name: A to Z" },
];

type BudgetFilterValues = {
  categories: CategoryList;
  categoryId: string;
  query: string;
  selectedEndDate: string;
  selectedStartDate: string;
  sort: string;
  status: string;
};

function getCategoryOptions(categories: CategoryList) {
  return [
    { value: "all", label: "All categories" },
    ...categories
      .filter((category) => category.type === "expense")
      .map((category) => ({ value: category.id, label: category.name })),
  ];
}

function getClearHref({
  selectedEndDate,
  selectedStartDate,
}: Pick<BudgetFilterValues, "selectedEndDate" | "selectedStartDate">) {
  const params = new URLSearchParams({
    start: selectedStartDate,
    end: selectedEndDate,
  });
  return `/budgets?${params.toString()}`;
}

function FilterRadios({
  groupId,
  label,
  name,
  options,
  value,
}: {
  groupId: string;
  label: string;
  name: string;
  options: { value: string; label: string }[];
  value: string;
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

export function DesktopBudgetFilters({
  categories,
  categoryId,
  query,
  selectedEndDate,
  selectedStartDate,
  sort,
  status,
}: BudgetFilterValues) {
  return (
    <aside className="hidden h-fit rounded-2xl border border-border bg-surface p-5 lg:sticky lg:top-6 lg:block">
      <h2 className="text-lg font-semibold">Filters</h2>
      <form action="/budgets" className="mt-5 space-y-4" method="get">
        <Input name="start" type="hidden" value={selectedStartDate} />
        <Input name="end" type="hidden" value={selectedEndDate} />
        <div className="space-y-2">
          <Label htmlFor="budget-search">Search</Label>
          <Input
            className="min-h-11 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            defaultValue={query}
            id="budget-search"
            name="q"
            placeholder="Search budgets"
            type="search"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="budget-category">Category</Label>
          <CustomSelect
            aria-label="Filter budgets by category"
            className="min-h-11"
            defaultValue={categoryId || "all"}
            id="budget-category"
            name="category"
            options={getCategoryOptions(categories)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="budget-status">Status</Label>
          <CustomSelect
            aria-label="Filter budgets by status"
            className="min-h-11"
            defaultValue={status || "all"}
            id="budget-status"
            name="status"
            options={statusOptions}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="budget-sort">Sort</Label>
          <CustomSelect
            aria-label="Sort budgets"
            className="min-h-11"
            defaultValue={sort}
            id="budget-sort"
            name="sort"
            options={sortOptions}
          />
        </div>
        <div className="flex flex-col gap-2 pt-1">
          <Button className="w-full" type="submit">
            Apply filters
          </Button>
          <Link
            className={buttonVariants({ className: "w-full", variant: "ghost" })}
            href={getClearHref({ selectedEndDate, selectedStartDate })}
          >
            Clear filters
          </Link>
        </div>
      </form>
    </aside>
  );
}

export function MobileBudgetControls({
  categories,
  categoryId,
  query,
  selectedEndDate,
  selectedStartDate,
  sort,
  status,
}: BudgetFilterValues) {
  return (
    <div className="mb-5 flex items-center gap-2 lg:hidden">
      <form
        action="/budgets"
        className="flex min-w-0 flex-1 items-center gap-2"
        method="get"
      >
        <Input name="start" type="hidden" value={selectedStartDate} />
        <Input name="end" type="hidden" value={selectedEndDate} />
        <Input name="category" type="hidden" value={categoryId || "all"} />
        <Input name="status" type="hidden" value={status || "all"} />
        <Input name="sort" type="hidden" value={sort} />
        <div className="relative min-w-0 flex-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            aria-label="Search budgets"
            className="min-h-11 w-full rounded-xl border border-input bg-background pl-9 pr-10 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            defaultValue={query}
            name="q"
            placeholder="Search budgets"
            type="search"
          />
          <Button
            aria-label="Submit budget search"
            className="absolute right-1 top-1/2 -translate-y-1/2"
            size="icon"
            type="submit"
            variant="ghost"
          >
            <Search aria-hidden="true" />
          </Button>
        </div>
      </form>

      <Popover>
        <PopoverTrigger
          render={
            <Button
              aria-label="Open budget filters"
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
          <form action="/budgets" className="space-y-4" method="get">
            <Input name="start" type="hidden" value={selectedStartDate} />
            <Input name="end" type="hidden" value={selectedEndDate} />
            <Input name="q" type="hidden" value={query} />
            <Accordion
              className="divide-y divide-border"
              keepMounted
              multiple
            >
              <AccordionItem value="category">
                <AccordionTrigger>Category</AccordionTrigger>
                <AccordionContent>
                  <FilterRadios
                    groupId="mobile-budget-category"
                    label="Category"
                    name="category"
                    options={getCategoryOptions(categories)}
                    value={categoryId || "all"}
                  />
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="status">
                <AccordionTrigger>Status</AccordionTrigger>
                <AccordionContent>
                  <FilterRadios
                    groupId="mobile-budget-status"
                    label="Status"
                    name="status"
                    options={statusOptions}
                    value={status || "all"}
                  />
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="sort">
                <AccordionTrigger>Sort</AccordionTrigger>
                <AccordionContent>
                  <FilterRadios
                    groupId="mobile-budget-sort"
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
                href={getClearHref({ selectedEndDate, selectedStartDate })}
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
