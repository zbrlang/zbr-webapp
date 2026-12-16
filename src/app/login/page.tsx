"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";

export default function LoginPage() {
  const [busy, setBusy] = useState(false);

  return (
    <div className="login">
      <header>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="https://zbrlang.tech/images/zbr-icon.png" alt="" />
        <b>ZBR</b>
      </header>
      <main>
        <div className="box">
          <h1>ZBR Dashboard</h1>
          <p className="intro">Manage and edit your ZBR bots with ease.</p>
          <button className="btn primary" disabled={busy} onClick={() => { setBusy(true); signIn("discord", { callbackUrl: "/dashboard" }); }}>
            {busy ? "Opening Discord..." : "Sign in with Discord"}
          </button>
          <p className="dim">You sign in through Discord. We never see your password.</p>
        </div>
        <ul>
          <li><b>Write commands</b><span>An editor with every ZBR function beside it.</span></li>
          <li><b>Run your bot</b><span>Start and stop it from the browser.</span></li>
          <li><b>Take it with you</b><span>Export the project and run it on your own machine.</span></li>
        </ul>
      </main>
      <footer>
        <a href="https://zbrlang.tech">Website</a>
        <a href="https://zbrlang.tech/docs">Docs</a>
        <a href="https://zbrlang.tech/terms">Terms</a>
        <a href="https://zbrlang.tech/privacy">Privacy</a>
      </footer>
    </div>
  );
}
