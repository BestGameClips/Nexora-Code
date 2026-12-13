import { useSyncExternalStore } from "react";
import { getUpdater, subscribeUpdater, installNow, closeDialog } from "./lib/updater";
import { MdView } from "./Markdown";
const fmt = (n: number) => (n < 1048576 ? (n / 1024).toFixed(0) + " KB" : (n / 1048576).toFixed(1) + " MB");
export function UpdateDialog() {
  const u = useSyncExternalStore(subscribeUpdater, getUpdater); if (!u.open) return null;
  const busy = u.state === "downloading" || u.state === "installing"; const pct = u.total > 0 ? Math.round((u.done / u.total) * 100) : 0;
  return (
    <div className="overlay" onMouseDown={() => !busy && closeDialog()}>
      <div className="palette dialog" role="dialog" aria-label="Mises à jour" onMouseDown={(e) => e.stopPropagation()}>
        <h2>Nouvelle version</h2>
        <p><strong>{`v${u.current}`}</strong> → <strong>{`v${u.version}`}</strong>{u.date && <span className="sd">{" · " + u.date.slice(0, 10)}</span>}</p>
        <h3>Notes de version</h3>
        {u.notes ? <MdView text={u.notes} /> : <p className="empty">Aucune note de version.</p>}
        {u.portable && <p className="sd">Version portable : téléchargez le zip depuis la page de publication, puis remplacez l’exécutable (vos données dans « data » sont conservées).</p>}
        {u.state === "downloading" && <><div className="jbar"><i style={{ width: pct + "%" }} /></div><p className="sd">{`Téléchargement… ${pct} %${u.total ? " · " + fmt(u.done) + " / " + fmt(u.total) : ""}`}</p></>}
        {u.state === "installing" && <p className="sd">Installation… l’application va redémarrer</p>}
        {u.state === "error" && <p className="terr">{u.message}</p>}
        {!busy && <div className="row2"><button className="btn" onClick={() => void installNow()}>{u.portable ? "Ouvrir la page de téléchargement" : "Télécharger et installer"}</button><button onClick={closeDialog}>Plus tard</button></div>}
      </div>
    </div>
  );
}
