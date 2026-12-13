import { getSettings } from "./settings";
const KEEP = new Set(["dockerfile", "makefile", "license", "licence", "readme", "procfile", "jenkinsfile", "vagrantfile", "gemfile", "rakefile"]);
/** Fichier créé sans extension : « .txt » est ajouté par sécurité (réglable). Les noms courants et les fichiers cachés sont exemptés. */
export function safeFileName(n: string): { name: string; added: boolean } {
  if (!getSettings().addTxt || n.includes(".") || KEEP.has(n.toLowerCase())) return { name: n, added: false };
  return { name: n + ".txt", added: true };
}
