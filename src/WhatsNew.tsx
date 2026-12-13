import { useSyncExternalStore } from "react";
import { getReleases, subscribeReleases, closeWhatsNew } from "./lib/releases";
import { MdView } from "./Markdown";
export function WhatsNew() {
  const r = useSyncExternalStore(subscribeReleases, getReleases); if (!r.open) return null;
  return (
    <div className="overlay" onMouseDown={closeWhatsNew}>
      <div className="palette dialog" role="dialog" aria-label="Nouveautés" onMouseDown={(e) => e.stopPropagation()}>
        <h2>Nouveautés</h2>
        {r.loading && <p className="empty">Chargement…</p>}
        {r.error && <p className="terr">{r.error}</p>}
        {r.items && r.items.length === 0 && <p className="empty">Aucune version publiée pour le moment.</p>}
        {r.items?.map((x) => <section key={x.tag} className="relnote"><h3>{x.name} <span className="sd">{x.date}</span></h3>{x.body ? <MdView text={x.body} /> : <p className="empty">Aucune note de version.</p>}</section>)}
        <div className="row2"><button className="btn" onClick={closeWhatsNew}>Fermer</button></div>
      </div>
    </div>
  );
}
