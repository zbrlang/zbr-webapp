const COLUMNS = [
  ["Product", [["Documentation", "https://zbrlang.tech/docs"], ["API", "https://zbrlang.tech/api"], ["Support Bot", "https://zbrlang.tech/support-bot"], ["GitHub", "https://github.com/zbrlang"]]],
  ["Ecosystem", [["Website", "https://zbrlang.tech"], ["Extensions", "https://zbrlang.tech/extensions"], ["Releases", "https://github.com/zbrlang/zbr/releases"], ["CLI", "https://www.npmjs.com/package/@zbrlang/zbr"]]],
  ["Legal", [["Privacy Policy", "https://zbrlang.tech/privacy"], ["Terms of Service", "https://zbrlang.tech/terms"], ["Support", "https://zbrlang.tech/contact"]]],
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
      <p className="dim">© 2026 ZBRLang. All rights reserved.</p>
    </footer>
  );
}
