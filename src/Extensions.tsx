import { useState, useSyncExternalStore } from "react";
import { getSettings, subscribe, update } from "./lib/settings";
import { getDocs, subscribeDocs, basename } from "./lib/docs";
import { getSftp, subscribeSftp } from "./lib/sftp";
import { EXTS, wsKey, setWs, type Ext } from "./lib/extensions";
import { Icon } from "./lib/icons";
import { Switch } from "./ui";
import { _ } from "./lib/translate";

type Flt = "all" | "on" | "off";
export function Extensions() {
  const s = useSyncExternalStore(subscribe, getSettings);
  const d = useSyncExternalStore(subscribeDocs, getDocs);
  const f = useSyncExternalStore(subscribeSftp, getSftp);
  const ws = wsKey(d.root, f.connected?.id ?? null);
  const [q, setQ] = useState(""); const [flt, setFlt] = useState<Flt>("all"); const [openId, setOpenId] = useState<string | null>(null);
  const st = (x: Ext) => { const g = s.extensions[x.id] ?? x.defaultOn, o = ws ? s.wsExt[ws]?.[x.id] : undefined; return { g, o, on: o ?? g }; };
  const list = EXTS.filter((x) => (_(x.name) + " " + _(x.desc)).toLowerCase().includes(q.trim().toLowerCase()) && (flt === "all" || (!x.status && (flt === "on") === st(x).on)));
  const real = EXTS.filter((x) => !x.status), active = real.filter((x) => st(x).on).length;
  return (<>
    <input type="search" placeholder="Rechercher une extension…" aria-label="Rechercher une extension…" value={q} onChange={(e) => setQ(e.target.value)} />
    <div className="seg extflt" role="radiogroup" aria-label="Filtre">{([["all", "Toutes"], ["on", "Activées"], ["off", "Désactivées"]] as [Flt, string][]).map(([k, l]) => <button key={k} role="radio" aria-checked={flt === k} onClick={() => setFlt(k)}>{l}</button>)}</div>
    <p className="empty">{_("{n} extensions · {m} actives", { n: real.length, m: active })}{ws ? <>{" · "}{_("Espace de travail :")} <strong>{d.root ? basename(d.root) : f.connected?.name}</strong></> : null}</p>
    {list.length === 0 && <p className="empty">Aucune extension ne correspond.</p>}
    {[...new Set(list.map((x) => x.category))].map((cat) => <section key={cat}><h2 className="extcat">{cat}</h2>{list.filter((x) => x.category === cat).map((x) => {
      const { g, o, on } = st(x), open = openId === x.id, planned = !!x.status;
      return (<div key={x.id} className={"ext" + (on ? "" : " off")}>
        <div className="exthead"><span className="exticon"><Icon n={x.icon} size={18} /></span>
          <div className="extmeta"><div><strong>{x.name}</strong> <span className="tag">{planned ? "Prévu" : "Intégrée"}</span></div><div className="sd">{`v${x.version} · ${x.publisher} · `}{x.category}</div></div>
          <Switch on={g} disabled={planned} set={(v) => update({ extensions: { ...s.extensions, [x.id]: v } })} label="Activée globalement" /></div>
        <p className="exdesc">{x.desc}</p>
        {!planned && <div className="row2"><span className={"tag" + (on ? " on" : "")}>{on ? "Activée" : "Désactivée"}{o !== undefined ? " · espace" : ""}</span>
          {ws && <div className="seg" role="radiogroup" aria-label="Cet espace de travail">
            {([["inherit", "Hériter"], ["on", "Activée ici"], ["off", "Désactivée ici"]] as const).map(([k, l]) => (
              <button key={k} role="radio" aria-checked={k === "inherit" ? o === undefined : (k === "on") === o && o !== undefined} onClick={() => setWs(ws, x.id, k === "inherit" ? null : k === "on")}>{l}</button>))}</div>}
          <span style={{ flex: 1 }} />{x.contributes.length > 0 && <button className="linkbtn" aria-expanded={open} onClick={() => setOpenId(open ? null : x.id)}>{open ? "Masquer les détails" : "Détails"}</button>}</div>}
        {open && <div className="extdet"><h4>Autorisations</h4><ul>{x.permissions.map((p) => <li key={p}>{p}</li>)}</ul><h4>Contributions</h4><ul>{x.contributes.map((p) => <li key={p}>{p}</li>)}</ul></div>}
      </div>);
    })}</section>)}
  </>);
}
