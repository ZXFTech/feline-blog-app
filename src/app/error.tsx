"use client";

import { AppErrorState } from "@/app/_components/AppErrorState";

export default function Error({ retry }: { retry: () => void }) {
  return <AppErrorState retry={retry} />;
}
