import type { Metadata } from "next";
import { Suspense } from "react";

import AlbumLoading from "@/app/album/_components/AlbumLoading";
import { AlbumShowcase } from "@/app/album/_components/AlbumShowcase";

export const metadata: Metadata = {
  title: "组件展示 · Album",
  description: "浏览 feline-blog-app 已有组件、状态、尺寸与主题表现。",
  robots: { index: false, follow: false },
};

export default function AlbumPage() {
  return (
    <Suspense fallback={<AlbumLoading />}>
      <AlbumShowcase />
    </Suspense>
  );
}
