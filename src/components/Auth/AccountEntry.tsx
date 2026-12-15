"use client";

import type { ComponentProps } from "react";
import { StyledLink } from "@/components/ui/styled-link";
import { useCtxAuth } from "@/providers/AuthProviders";

type AccountEntryProps = Pick<
  ComponentProps<typeof StyledLink>,
  "children" | "className" | "variant"
>;

export function AccountEntry(props: AccountEntryProps) {
  const { hasSession, authUnavailable } = useCtxAuth();
  if (!hasSession || authUnavailable) return null;

  return <StyledLink href="/profile" {...props} />;
}
