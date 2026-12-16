"use client";

import Dialog from "./Dialog";

export default function ExportGuideModal({ isOpen, onClose, onConfirm }: { isOpen: boolean; onClose: () => void; onConfirm: () => void }) {
  if (!isOpen) return null;
  return (
    <Dialog title="Export project" onClose={onClose}>
      <p className="dim">You are about to export your bot&apos;s configuration. To run it locally:</p>
      <ol style={{ listStyle: "decimal", paddingLeft: 20, margin: "12px 0" }}>
        <li>Install the ZBR CLI with the <a className="underline" href="https://zbrlang.tech/docs/guides/installation" target="_blank" rel="noopener noreferrer">installation guide</a>.</li>
        <li>Unzip the download and open a terminal in that folder.</li>
        <li>Run <code className="mono">zbr run</code>. <button className="underline cursor-pointer" onClick={() => navigator.clipboard.writeText("zbr run")}>Copy</button></li>
      </ol>
      <p className="dim">Make sure your environment variables are set in the project root. The export includes your bot token, so keep the file private.</p>
      <div className="foot">
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn primary" onClick={() => { onConfirm(); onClose(); }}>Download ZIP</button>
      </div>
    </Dialog>
  );
}
