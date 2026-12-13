import { invoke } from "@tauri-apps/api/core";
import { getVersion } from "@tauri-apps/api/app";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { inTauri, getSettings, update } from "./settings";
import { showWhatsNew } from "./releases";
import { REPO_URL } from "./brand";
import { toast } from "./toast";
import { log } from "./log";
import { _ } from "./translate";

export interface UpdState { current: string; state: "idle" | "checking" | "available" | "none" | "downloading" | "installing" | "error"; version?: string; date?: string; notes?: string; done: number; total: number; message: string; portable: boolean; open: boolean; }
let st: UpdState = { current: "", state: "idle", done: 0, total: 0, message: "", portable: false, open: false };
let pending: Update | null = null; const subs = new Set<() => void>();
const set = (p: Partial<UpdState>) => { st = { ...st, ...p }; subs.forEach((f) => f()); };
export const getUpdater = () => st;
export const subscribeUpdater = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const openDialog = () => set({ open: true });
export const closeDialog = () => set({ open: false });

const friendly = (e: unknown) => {
  const m = String(e);
  return /pubkey|public key|signature|plugin|updater|not allowed/i.test(m) ? `${_("Les mises à jour ne sont pas encore configurées (clé de signature absente ou invalide).")} (${m.slice(0, 120)})` : m;
};

export async function initUpdater() {
  if (!inTauri) return;
  try { set({ current: await getVersion(), portable: await invoke<boolean>("is_portable") }); } catch { /* version inconnue */ }
  const last = getSettings().lastSeenVersion;
  if (st.current && last && last !== st.current) { toast("success", _("Mis à jour vers v{v}", { v: st.current })); void showWhatsNew(); }
  if (st.current && last !== st.current) update({ lastSeenVersion: st.current });
  if (getSettings().checkUpdates) window.setTimeout(() => void checkNow(true), 6000);
}
/** silent = vérification au démarrage : pas de fenêtre, seulement une notification s'il y a du nouveau. */
export async function checkNow(silent = false) {
  if (!inTauri || st.state === "checking" || st.state === "downloading") return;
  set({ state: "checking", message: "" });
  try {
    const u = await check({ timeout: 20000 });
    if (u) {
      pending = u; set({ state: "available", version: u.version, date: u.date, notes: u.body, open: !silent });
      log("info", _("Mise à jour disponible : v{v}", { v: u.version })); if (silent) toast("info", _("Mise à jour disponible : v{v}", { v: u.version }));
    } else { set({ state: "none" }); if (!silent) toast("success", _("Vous avez la dernière version")); }
  } catch (e) {
    const m = friendly(e); set({ state: "error", message: m }); log("error", m); if (!silent) toast("error", m);
  }
}
export async function installNow() {
  if (st.portable || !pending) { void invoke("open_url", { url: REPO_URL + "/releases/latest" }); return; }
  set({ state: "downloading", done: 0, total: 0 });
  try {
    await pending.downloadAndInstall((ev) => {
      if (ev.event === "Started") set({ total: ev.data.contentLength ?? 0 });
      else if (ev.event === "Progress") set({ done: st.done + ev.data.chunkLength });
      else set({ state: "installing" });
    });
    set({ state: "installing" }); await relaunch();
  } catch (e) { const m = friendly(e); set({ state: "error", message: m }); log("error", m); toast("error", m); }
}
