"use client";

import { ReactNode, useState } from "react";
import Dialog from "./Dialog";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: ReactNode;
  confirmText: string;
  confirmValue?: string;
}

export default function ConfirmationModal(props: Props) {
  return props.isOpen ? <Confirm {...props} /> : null;
}

function Confirm({ onClose, onConfirm, title, description, confirmText, confirmValue }: Props) {
  const [typed, setTyped] = useState("");
  const ready = !confirmValue || typed === confirmValue;
  return (
    <Dialog title={title} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (ready) { onConfirm(); onClose(); } }}>
        <div className="dim">{description}</div>
        {confirmValue && (
          <label style={{ display: "block", marginTop: 14 }}>
            Type <b className="mono select-all">{confirmValue}</b> to confirm
            <input className="field mono" value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus />
          </label>
        )}
        <div className="foot">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn primary" disabled={!ready}>{confirmText}</button>
        </div>
      </form>
    </Dialog>
  );
}
