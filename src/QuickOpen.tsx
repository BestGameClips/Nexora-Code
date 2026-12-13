import { useEffect, useMemo, useRef, useState } from "react";
import { getDocs, openFile, basename } from "./lib/docs";
import { listFiles } from "./lib/search";
import { fuzzy } from "./lib/commands";
import { FileIcon } from "./lib/fileicons";

export function QuickOpen({ onClose }: { onClose: () => void }) {
  const root = getDocs().root; const [files, setFiles] = useState<string[] | null>(null); const [q, setQ] = useState(""); const [i, setI] = useState(0);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus(); if (root) listFiles().then(setFiles).catch(() => setFiles([])); }, []);
  const items = useMemo(() => (files ?? []).map((rel) => ({ rel, sc: q ? Math.max(fuzzy(q, basename(rel)) * 3, fuzzy(q, rel)) : 0 })).filter((x) => x.sc >= 0).sort((a, b) => b.sc - a.sc || a.rel.length - b.rel.length).slice(0, 60), [files, q]);
  const open = (n: number) => { const it = items[n]; onClose(); if (it && root) void openFile(root.replace(/[\\/]+$/, "") + "\\" + it.rel.replace(/\//g, "\\")); };
  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className="palette" role="dialog" aria-label="Ouvrir un fichier…" onMouseDown={(e) => e.stopPropagation()}>
        <input ref={ref} value={q} placeholder="Tapez le nom d’un fichier…" onChange={(e) => { setQ(e.target.value); setI(0); }}
          onKeyDown={(e) => { if (e.key === "Escape") onClose(); else if (e.key === "ArrowDown") { setI(Math.min(i + 1, items.length - 1)); e.preventDefault(); } else if (e.key === "ArrowUp") { setI(Math.max(i - 1, 0)); e.preventDefault(); } else if (e.key === "Enter") open(i); }} />
        <ul>{!root ? <li className="empty">Ouvrez d’abord un dossier (Ctrl+O).</li> : files === null ? <li className="empty">Chargement…</li> : items.length === 0 ? <li className="empty">Aucun fichier ne correspond.</li>
          : items.map((x, n) => <li key={x.rel} className={n === i ? "sel" : ""} onMouseEnter={() => setI(n)} onClick={() => open(n)}><span className="qo"><FileIcon name={basename(x.rel)} />{basename(x.rel)}</span><span className="sd">{x.rel.includes("/") ? x.rel.slice(0, x.rel.lastIndexOf("/")) : ""}</span></li>)}</ul>
      </div>
    </div>
  );
}
