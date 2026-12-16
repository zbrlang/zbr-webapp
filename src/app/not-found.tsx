import Link from "next/link";

export default function NotFound() {
  return (
    <div className="app">
      <header className="bar"><Link href="/dashboard" className="logo">ZBR</Link></header>
      <main className="m-auto p-6 text-center">
        <h1>404</h1>
        <p className="dim" style={{ margin: "8px 0 16px" }}>This page does not exist.</p>
        <Link href="/dashboard" className="btn primary">Back to your bots</Link>
      </main>
    </div>
  );
}
