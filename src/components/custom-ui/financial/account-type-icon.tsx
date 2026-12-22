import {
  Landmark,
  PiggyBank,
  Smartphone,
  Wallet,
  WalletCards,
} from "lucide-react";

export function AccountTypeIcon({ type }: { type: string }) {
  switch (type) {
    case "bank":
      return <Landmark aria-hidden="true" className="size-4" />;
    case "cash":
      return <Wallet aria-hidden="true" className="size-4" />;
    case "ewallet":
      return <Smartphone aria-hidden="true" className="size-4" />;
    case "savings":
      return <PiggyBank aria-hidden="true" className="size-4" />;
    default:
      return <WalletCards aria-hidden="true" className="size-4" />;
  }
}
