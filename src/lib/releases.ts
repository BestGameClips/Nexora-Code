import { REPO_URL } from "./brand";

export interface Rel { tag: string; name: string; date: string; body: string; }
let st = { open: false, items: null as Rel[] | null, loading: false, error: null as string | null }; const subs = new Set<() => void>();
const set = (p: Partial<typeof st>) => { st = { ...st, ...p }; subs.forEach((f) => f()); };
export const getReleases = () => st;
export const subscribeReleases = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const closeWhatsNew = () => set({ open: false });
/** Affiche les notes des dernières versions publiées sur GitHub Releases. */
export async function showWhatsNew() {
  set({ open: true }); if (st.items || st.loading) return;
  set({ loading: true, error: null });
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO_URL.replace("https://github.com/", "")}/releases?per_page=8`, { headers: { Accept: "application/vnd.github+json" } });
    if (!r.ok) throw new Error(`GitHub : HTTP ${r.status}`);
    const j = (await r.json()) as { tag_name: string; name: string | null; published_at: string | null; body: string | null; draft: boolean }[];
    set({ items: j.filter((x) => !x.draft).map((x) => ({ tag: x.tag_name, name: x.name ?? x.tag_name, date: (x.published_at ?? "").slice(0, 10), body: x.body ?? "" })) });
  } catch (e) { set({ error: String(e) }); } finally { set({ loading: false }); }
}
