import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { getDocs, subscribeDocs, openFileAt } from "./lib/docs";
import { searchText, type Hit, type Out } from "./lib/search";
import { FileIcon } from "./lib/fileicons";
import { _ } from "./lib/translate";

export function SearchView() {
  const root = useSyncExternalStore(subscribeDocs, () => getDocs().root);
  const [q, setQ] = useState(""); const [cs, setCs] = useState(false), [ww, setWw] = useState(false), [rx, setRx] = useState(false);
  const [out, setOut] = useState<Out | null>(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const seq = useRef(0); const inp = useRef<HTMLInputElement>(null);
  useEffect(() => { inp.current?.focus(); }, []);
  useEffect(() => {
    if (!root || !q) { setOut(null); setErr(null); return; }
    const n = ++seq.current;
    const t = window.setTimeout(async () => {
      setBusy(true);
      try { const r = await searchText(q, cs, ww, rx); if (n === seq.current) { setOut(r); setErr(null); } }
      catch (e) { if (n === seq.current) { setErr(String(e)); setOut(null); } }
      finally { if (n === seq.current) setBusy(false); }
    }, 300);
    return () => window.clearTimeout(t);
  }, [root, q, cs, ww, rx]);
  if (!root) return <div className="emptybox"><strong>Aucun dossier ouvert</strong><span>Ouvrez un dossier pour parcourir et modifier vos fichiers.</span></div>;
  const groups = new Map<string, Hit[]>(); out?.hits.forEach((h) => groups.set(h.rel, [...(groups.get(h.rel) ?? []), h]));
  const tg = (on: boolean, set: (v: boolean) => void, label: string, txt: string) => <button className="tgl" aria-pressed={on} title={label} aria-label={label} onClick={() => set(!on)}>{txt}</button>;
  return (<>
    <div className="row2"><input ref={inp} type="search" placeholder="Rechercher dans le dossier ouvert…" aria-label="Rechercher dans le dossier ouvert…" value={q} onChange={(e) => setQ(e.target.value)} />
      {tg(cs, setCs, "Respecter la casse", "Aa")}{tg(ww, setWw, "Mot entier", "ab")}{tg(rx, setRx, "Expression régulière", ".*")}</div>
    {busy && <p className="empty">Recherche en cours…</p>}
    {err && <div className="terr">{err}</div>}
    {out && !busy && <p className="empty">{out.hits.length === 0 ? _("Aucun résultat.") : _("{n} résultats dans {f} fichiers", { n: out.hits.length, f: out.files })}{out.truncated ? " · " + _("Résultats limités aux 2000 premiers.") : ""}</p>}
    {[...groups].map(([rel, hits]) => (
      <div key={rel} className="hgroup"><div className="hfile" title={rel}><FileIcon name={rel.split("/").pop() ?? rel} /><span className="tname">{rel}</span><span className="tag">{hits.length}</span></div>
        {hits.map((h, i) => <button key={i} className="hit" onClick={() => void openFileAt(h.path, h.line, h.col)}><span className="hl">{h.line}</span><span className="ht">{h.text}</span></button>)}</div>))}
  </>);
}
