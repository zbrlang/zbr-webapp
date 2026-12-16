"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function AccountNav() {
  const path = usePathname();
  return (
    <nav className="rail" aria-label="Account">
      <Link href="/dashboard" className="back">← All bots</Link>
      {[["profile", "Profile"], ["settings", "Settings"]].map(([p, label]) => (
        <Link key={p} href={`/dashboard/${p}`} aria-current={path === `/dashboard/${p}` ? "page" : undefined}>{label}</Link>
      ))}
    </nav>
  );
}
