import type * as Monaco from "monaco-editor";
import { checkZbr, type Severity } from "./zbr-check";
import signatures from "./zbr-signatures.json";

export type Marker = { line: number; column: number; severity: Severity; message: string };

export function diagnose(monaco: typeof Monaco, model: Monaco.editor.ITextModel): Marker[] {
  const found = checkZbr(model.getValue(), signatures).map((p) => {
    const from = model.getPositionAt(p.start);
    const to = model.getPositionAt(p.end);
    return { from, to, severity: p.severity, message: p.message };
  });
  monaco.editor.setModelMarkers(model, "zbr", found.map((p) => ({
    severity: p.severity === "error" ? monaco.MarkerSeverity.Error : monaco.MarkerSeverity.Hint,
    message: p.message,
    startLineNumber: p.from.lineNumber,
    startColumn: p.from.column,
    endLineNumber: p.to.lineNumber,
    endColumn: p.to.column,
    source: "zbr",
  })));
  return found.map((p) => ({ line: p.from.lineNumber, column: p.from.column, severity: p.severity, message: p.message }));
}
