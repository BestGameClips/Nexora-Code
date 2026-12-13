import * as monaco from "monaco-editor";
import { parseAllDocuments, type Document } from "yaml";

let gate: () => boolean = () => true;
export const setConfigGate = (f: () => boolean) => { gate = f; };
const OWNER = "nexora-config";

/** YAML guidé (Entrée après « clé: » indente, Entrée dans une liste continue avec « - ») et TOML (non fourni par Monaco). */
export function setupConfigLanguages() {
  monaco.languages.setLanguageConfiguration("yaml", {
    comments: { lineComment: "#" }, brackets: [["{", "}"], ["[", "]"]],
    autoClosingPairs: [{ open: "{", close: "}" }, { open: "[", close: "]" }, { open: '"', close: '"', notIn: ["string"] }, { open: "'", close: "'", notIn: ["string", "comment"] }],
    onEnterRules: [
      { beforeText: /^\s*(?:-\s+)?[^\s#:-][^#]*:\s*$/, action: { indentAction: monaco.languages.IndentAction.Indent } },
      { beforeText: /^\s*-\s+\S.*$/, action: { indentAction: monaco.languages.IndentAction.None, appendText: "- " } },
    ],
  });
  monaco.languages.register({ id: "toml", extensions: [".toml"], aliases: ["TOML"] });
  monaco.languages.setLanguageConfiguration("toml", { comments: { lineComment: "#" }, brackets: [["[", "]"], ["{", "}"]], autoClosingPairs: [{ open: "[", close: "]" }, { open: "{", close: "}" }, { open: '"', close: '"' }, { open: "'", close: "'" }] });
  monaco.languages.setMonarchTokensProvider("toml", { tokenizer: { root: [
    [/#.*$/, "comment"], [/^\s*\[\[?[^\]]+\]\]?/, "type"], [/^\s*[\w.\-"']+(?=\s*=)/, "attribute.name"],
    [/"""/, "string", "@ml"], [/"([^"\\]|\\.)*"/, "string"], [/'[^']*'/, "string"], [/\b(true|false)\b/, "keyword"], [/[+-]?\d[\d_]*(\.\d+)?/, "number"], [/[=,]/, "delimiter"],
  ], ml: [[/"""/, "string", "@pop"], [/[^"]+|"/, "string"]] } } as monaco.languages.IMonarchLanguage);
}
/** Indentation par défaut de 2 espaces pour le YAML (jamais de tabulation). */
export function applyDefaults(model: monaco.editor.ITextModel) {
  if (model.getLanguageId() === "yaml") model.updateOptions({ insertSpaces: true, tabSize: 2, trimAutoWhitespace: true });
}
type Marker = monaco.editor.IMarkerData;
type Issue = { message: string; linePos?: readonly { line: number; col: number }[] };
function check(model: monaco.editor.ITextModel): Marker[] {
  const lang = model.getLanguageId(), text = model.getValue(), out: Marker[] = [];
  if (lang === "yaml") {
    const push = (e: Issue, severity: monaco.MarkerSeverity) => {
      const a = e.linePos?.[0] ?? { line: 1, col: 1 }, b = e.linePos?.[1];
      out.push({ severity, message: e.message.split("\n")[0], startLineNumber: a.line, startColumn: a.col, endLineNumber: (b ?? a).line, endColumn: b ? b.col : a.col + 1 });
    };
    for (const d of Array.from(parseAllDocuments(text, { prettyErrors: true }) as unknown as Document[])) {
      d.errors.forEach((e) => push(e, monaco.MarkerSeverity.Error)); d.warnings.forEach((e) => push(e, monaco.MarkerSeverity.Warning));
    }
  } else if (lang === "ini") {
    const seen = new Set<string>(); let section = "";
    text.split(/\r?\n/).forEach((line, i) => {
      const t = line.trim(); if (!t || /^[#;]/.test(t)) return;
      const sec = /^\[(.+)]$/.exec(t); if (sec) { section = sec[1]; return; }
      const k = /^([^=:]+)[=:]/.exec(t)?.[1].trim(); if (!k) return;
      const id = section + "|" + k;
      if (seen.has(id)) out.push({ severity: monaco.MarkerSeverity.Warning, message: "Clé en double : " + k, startLineNumber: i + 1, startColumn: 1, endLineNumber: i + 1, endColumn: line.length + 1 });
      seen.add(id);
    });
  }
  return out;
}
/** Validation en direct (500 ms après la dernière frappe) quand l'extension est activée. */
export function watchConfig(model: monaco.editor.ITextModel) {
  let t: number | undefined;
  const run = () => { try { monaco.editor.setModelMarkers(model, OWNER, gate() ? check(model) : []); } catch { monaco.editor.setModelMarkers(model, OWNER, []); } };
  run(); model.onDidChangeContent(() => { window.clearTimeout(t); t = window.setTimeout(run, 500); });
}
