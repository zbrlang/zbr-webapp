"use client";

import { useSyncExternalStore } from "react";
import TopBar from "../../components/TopBar";
import AccountNav from "../../components/AccountNav";

function watchTheme(changed: () => void) {
  const observer = new MutationObserver(changed);
  observer.observe(document.documentElement, { attributeFilter: ["class"] });
  return () => observer.disconnect();
}

export default function AccountSettingsPage() {
  const dark = useSyncExternalStore(watchTheme, () => document.documentElement.classList.contains("dark"), () => true);

  const theme = (next: boolean) => {
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("theme", next ? "dark" : "light");
  };

  return (
    <div className="app">
      <TopBar crumb="Settings" />
      <div className="bot">
      <AccountNav />
      <main className="main">
        <div className="page">
          <div className="head"><h1>Account settings</h1></div>
          <div className="row">
            <div><b>Theme</b></div>
            <div className="choices">
              <button className="btn" aria-pressed={dark} onClick={() => theme(true)}>Dark</button>
              <button className="btn" aria-pressed={!dark} onClick={() => theme(false)}>Light</button>
            </div>
          </div>
          <div className="row"><div><b>Email notifications</b></div><span className="dim">Coming soon</span></div>
          <div className="row">
            <div><b>Delete account</b><span>Removes your account and all bot data.</span></div>
            <div><button className="btn" disabled>Delete my account</button><p className="dim mt-1">Not available yet.</p></div>
          </div>
        </div>
      </main>
      </div>
    </div>
  );
}
