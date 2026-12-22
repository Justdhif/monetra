"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";

type UserAvatarProps = {
  src?: string | null;
  name?: string | null;
  email?: string | null;
  size?: number;
  className?: string;
};

function getInitials(name?: string | null, email?: string | null) {
  const source = name?.trim() || email?.trim() || "U";
  const parts = source.split(/\s+/).filter(Boolean);

  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }

  return source.slice(0, 2).toUpperCase();
}

export function UserAvatar({
  src,
  name,
  email,
  size = 36,
  className,
}: UserAvatarProps) {
  const [hasError, setHasError] = useState(false);
  const label = name?.trim() || email?.trim() || "User avatar";

  if (src && !hasError) {
    return (
      <Image
        alt={label}
        className={cn(
          "shrink-0 rounded-full border border-border object-cover",
          className,
        )}
        height={size}
        onError={() => setHasError(true)}
        src={src}
        width={size}
      />
    );
  }

  return (
    <span
      aria-label={label}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full border border-border bg-muted text-xs font-semibold text-foreground",
        className,
      )}
      style={{ height: size, width: size }}
    >
      {getInitials(name, email)}
    </span>
  );
}
