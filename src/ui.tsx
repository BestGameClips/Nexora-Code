import type { ReactNode } from "react";
export const Row = ({ title, desc, children }: { title: string; desc?: string; children: ReactNode }) => (
  <div className="srow"><div><div className="st">{title}</div>{desc && <div className="sd">{desc}</div>}</div><div className="sc">{children}</div></div>
);
export const Switch = ({ on, set, label, disabled }: { on: boolean; set: (v: boolean) => void; label: string; disabled?: boolean }) => (
  <button role="switch" aria-checked={on} aria-label={label} disabled={disabled} className="switch" onClick={() => set(!on)}><i /></button>
);
