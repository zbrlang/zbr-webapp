const COLUMNS = [
  ["Product", [["Documentation", "https://zbrlang.org/docs"], ["API", "https://zbrlang.org/api"], ["Support Bot", "https://zbrlang.org/support-bot"], ["GitHub", "https://github.com/zbrlang"]]],
  ["Ecosystem", [["Website", "https://zbrlang.org"], ["Extensions", "https://zbrlang.org/extensions"], ["Releases", "https://github.com/zbrlang/zbr/releases"], ["CLI", "https://www.npmjs.com/package/@zbrlang/zbr"]]],
  ["Legal", [["Privacy Policy", "https://zbrlang.org/privacy"], ["Terms of Service", "https://zbrlang.org/terms"], ["Support", "https://zbrlang.org/contact"]]],
] as const;

export default function Footer() {
  return (
    <footer className="site-foot">
      <div className="cols">
        <div><p>ZBR is a scripting language for Discord bots powered by a high-performance Rust runtime engine.</p></div>
        {COLUMNS.map(([title, links]) => (
          <nav key={title} aria-label={title}>
            <b>{title}</b>
            {links.map(([label, href]) => <a key={label} href={href} target="_blank" rel="noopener noreferrer">{label}</a>)}
          </nav>
        ))}
      </div>
      <p className="dim">© 2026 ZBRLang, grown at <a href="https://zerogrove.com" target="_blank" rel="noopener noreferrer" style={{ color: "inherit", textDecoration: "underline" }}>Zerogrove</a></p>
    </footer>
  );
}
