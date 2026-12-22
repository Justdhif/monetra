import {
  ArrowLeftRight,
  BadgePercent,
  Banknote,
  Briefcase,
  Calculator,
  ChartLine,
  Coins,
  CreditCard,
  DollarSign,
  Landmark,
  PieChart,
  PiggyBank,
  Receipt,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from "lucide-react";

const financeIcons = [
  Wallet,
  Banknote,
  Coins,
  PiggyBank,
  CreditCard,
  Landmark,
  Receipt,
  TrendingUp,
  PieChart,
  DollarSign,
  Calculator,
  BadgePercent,
  ArrowLeftRight,
  Briefcase,
  ChartLine,
  ShieldCheck,
];

const rotationClasses = [
  "-rotate-12",
  "rotate-6",
  "-rotate-6",
  "rotate-12",
  "-rotate-3",
  "rotate-3",
];

const offsetClasses = [
  "translate-y-0 translate-x-0",
  "translate-y-2 -translate-x-1",
  "-translate-y-1.5 translate-x-1.5",
  "translate-y-1 translate-x-2",
  "-translate-y-2 -translate-x-1",
];

const sizeClasses = ["size-8", "size-9", "size-10"];

const TILE_COUNT = 224;

export function FinancePatternBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none"
    >
      <div className="grid h-full w-full grid-cols-7 content-center justify-items-center gap-2.5 p-2 opacity-[0.11] sm:grid-cols-10 sm:gap-3 md:grid-cols-12 lg:grid-cols-14 dark:opacity-[0.13]">
        {Array.from({ length: TILE_COUNT }, (_, index) => {
          const Icon = financeIcons[(index * 7 + 3) % financeIcons.length];
          const rotation = rotationClasses[index % rotationClasses.length];
          const offset = offsetClasses[(index * 3) % offsetClasses.length];
          const size = sizeClasses[(index * 5) % sizeClasses.length];

          return (
            <div
              className={`flex items-center justify-center text-primary ${rotation} ${offset}`}
              key={index}
            >
              <Icon className={size} strokeWidth={1.35} />
            </div>
          );
        })}
      </div>

      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,var(--background)_0%,transparent_72%)]" />
    </div>
  );
}
