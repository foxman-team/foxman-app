"use client";

import dynamic from "next/dynamic";

const FoxmanApp = dynamic(
  () => import("@/app/_components/foxman-app").then((m) => m.FoxmanApp),
  { ssr: false },
);

export default function HomePage() {
  return <FoxmanApp />;
}
