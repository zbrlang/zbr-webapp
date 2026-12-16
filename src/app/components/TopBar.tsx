"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { toast } from "sonner";
import ConfirmationModal from "./ConfirmationModal";
import Palette from "./Palette";
import { toggleTheme } from "./theme";

export default function TopBar({ crumb, children }: { crumb?: React.ReactNode; children?: React.ReactNode }) {
  const { data: session } = useSession();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [search, setSearch] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const name = session?.user?.name || "User";

  useEffect(() => {
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !menu.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, []);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setSearch((v) => !v);
      }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);

  const logout = async () => {
    await signOut({ redirect: false });
    toast.success("Logged out successfully");
    router.push("/login");
  };

  return (
    <header className="bar">
      <Link href="/dashboard" className="logo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="https://zbrlang.tech/images/zbr-icon.png" alt="" />
        <span className={crumb ? "hide-small" : undefined}>ZBR</span>
      </Link>
      {crumb && <><span className="dim">/</span><Link href="/dashboard" className="hide-small dim hover:underline">Bots</Link><span className="dim hide-small">/</span><span className="crumb">{crumb}</span></>}
      <div className="actions">
        <button className="btn search" onClick={() => setSearch(true)} aria-label="Search"><span>Search</span><kbd className="hide-small dim mono">Ctrl K</kbd></button>
        {children}
        <div className="menu" ref={menu}>
          <button className="btn" aria-expanded={open} onClick={() => setOpen(!open)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {session?.user?.image && <img className="avatar" src={session.user.image} alt="" />}
            <span className={session?.user?.image ? "hide-small" : "name"}>{name}</span>
          </button>
          {open && (
            <div onClick={() => setOpen(false)}>
              <Link href="/dashboard">All bots</Link>
              <Link href="/dashboard/profile">Profile</Link>
              <Link href="/dashboard/settings">Settings</Link>
              <button onClick={toggleTheme}>Switch light / dark</button>
              <hr />
              <a href="https://zbrlang.tech/docs" target="_blank" rel="noopener noreferrer">Docs</a>
              <a href="https://zbrlang.tech/docs/guides/webapp-getting-started" target="_blank" rel="noopener noreferrer">Help</a>
              <a href="https://zbrlang.tech" target="_blank" rel="noopener noreferrer">Website</a>
              <a href="https://github.com/zbrlang" target="_blank" rel="noopener noreferrer">GitHub</a>
              <hr />
              <button onClick={() => setLeaving(true)}>Log out</button>
            </div>
          )}
        </div>
      </div>
      {search && <Palette onClose={() => setSearch(false)} />}
      <ConfirmationModal isOpen={leaving} onClose={() => setLeaving(false)} onConfirm={logout} title="Log out" description="Log out of your ZBR account?" confirmText="Log out" />
    </header>
  );
}
