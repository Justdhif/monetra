"use client";

import { useActionState, useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { savePreferencesAction, type FinanceActionState } from "@/app/(app)/actions";
import { useFinanceActionToast } from "@/components/custom-ui/feedback/use-finance-action-toast";
import { ThemeToggle } from "@/components/custom-ui/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: FinanceActionState = { message: "", success: false };

export function PreferencesForm({
  displayName,
  defaultCurrency,
  timezone,
  theme,
}: {
  displayName: string;
  defaultCurrency: string;
  timezone: string;
  theme: string;
}) {
  const [state, formAction, pending] = useActionState(
    savePreferencesAction,
    initialState,
  );
  const [themePreference, setThemePreference] = useState(theme);
  const { setTheme } = useTheme();
  useFinanceActionToast(state);

  useEffect(() => {
    if (state.success && state.theme) setTheme(state.theme);
  }, [setTheme, state.success, state.theme]);

  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2">
      <Label className="flex-col items-stretch text-sm font-medium">
        Display name
        <Input
          className="min-h-11 w-full rounded-xl border border-input bg-background px-3 font-normal outline-none focus-visible:ring-2 focus-visible:ring-ring"
          defaultValue={displayName}
          maxLength={80}
          name="displayName"
        />
      </Label>
      <Label className="flex-col items-stretch text-sm font-medium">
        Default currency
        <Input
          className="min-h-11 w-full rounded-xl border border-input bg-background px-3 font-normal uppercase outline-none focus-visible:ring-2 focus-visible:ring-ring"
          defaultValue={defaultCurrency}
          maxLength={3}
          name="defaultCurrency"
          required
        />
      </Label>
      <Label className="flex-col items-stretch text-sm font-medium">
        Time zone
        <Input
          className="min-h-11 w-full rounded-xl border border-input bg-background px-3 font-normal outline-none focus-visible:ring-2 focus-visible:ring-ring"
          defaultValue={timezone}
          maxLength={64}
          name="timezone"
          required
        />
      </Label>
      <input name="theme" type="hidden" value={themePreference} />
      <div className="flex items-center justify-between gap-4 sm:col-span-2">
        <div>
          <p className="text-sm font-medium">Appearance</p>
          <p className="text-xs text-muted-foreground">
            Switch between light and dark themes.
          </p>
        </div>
        <ThemeToggle onThemeChange={setThemePreference} />
      </div>
      <div className="space-y-2 sm:col-span-2">
        {state.message && !state.success ? (
          <p
            className="text-sm text-destructive"
            role="alert"
          >
            {state.message}
          </p>
        ) : null}
        <Button className="min-h-11" disabled={pending} type="submit">
          {pending ? "Saving preferences..." : "Save preferences"}
        </Button>
      </div>
    </form>
  );
}
