"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import TopBar from "../../components/TopBar";
import AccountNav from "../../components/AccountNav";

export default function ProfilePage() {
  const { data: session } = useSession();
  const [show, setShow] = useState(false);
  const user = session?.user;
  const email = user?.email || "No email available";

  return (
    <div className="app">
      <TopBar crumb="Profile" />
      <div className="bot">
      <AccountNav />
      <main className="main">
        <div className="page">
          <div className="head">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {user?.image && <img src={user.image} alt="" width={48} height={48} />}
              <h1>{user?.name || "User"}</h1>
            </div>
          </div>
          <div className="row">
            <div><b>Email</b></div>
            <div className="flex items-center gap-3">
              <span className="mono">{show ? email : email.replace(/(.{2})(.*)(@.*)/, "$1***$3")}</span>
              <button className="btn" onClick={() => setShow(!show)}>{show ? "Hide" : "Show"}</button>
            </div>
          </div>
          <div className="row"><div><b>Account ID</b></div><span className="mono break-all">{user?.id || "Unknown"}</span></div>
          <div className="row"><div><b>Plan</b></div><span>Free tier</span></div>
          <div className="row"><div><b>Signed in with</b></div><span>Discord</span></div>
          <div className="row"><div><b>Permissions</b><span>Read only.</span></div><span>Manage bots, create commands, use variables, view analytics, billing access</span></div>
        </div>
      </main>
      </div>
    </div>
  );
}
