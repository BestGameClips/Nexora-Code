import { getSettings, update } from "./settings";
import type { IconName } from "./icons";
import { getDocs } from "./docs";
import { getSftp } from "./sftp";
export interface Ext { id: string; name: string; desc: string; defaultOn: boolean; icon: IconName; status?: "planned"; category: string; version: string; publisher: string; permissions: string[]; contributes: string[]; }
export const EXTS: Ext[] = [
  { id: "icons", name: "Icônes de fichiers", desc: "Icônes par type de fichier et de dossier (explorateur, onglets, SFTP).", defaultOn: true, icon: "file", category: "Apparence", version: "1.0.0", publisher: "Nexora",
    permissions: ["Lire les noms des fichiers affichés"], contributes: ["3 jeux d’icônes : Badges, Minimal, Aucun", "Reconnaissance de plus de 60 types de fichiers et de dossiers"] },
  { id: "markdown", name: "Aperçu Markdown", desc: "Aperçu en direct des fichiers .md, comme README.md.", defaultOn: true, icon: "eye", category: "Éditeur", version: "1.0.0", publisher: "Nexora",
    permissions: ["Lire le contenu du fichier ouvert (nettoyé, images distantes bloquées)"], contributes: ["Commande : Aperçu Markdown (Ctrl+Maj+V)", "Bouton Aperçu dans la barre d’onglets"] },
  { id: "search", name: "Recherche et ouverture rapide", desc: "Ctrl+P pour ouvrir un fichier par son nom, Ctrl+Maj+F pour chercher dans tout le dossier.", defaultOn: true, icon: "search", category: "Outils", version: "1.0.0", publisher: "Nexora",
    permissions: ["Lire les fichiers texte du dossier ouvert (hors .git, node_modules, target, dist)"], contributes: ["Commandes : Ouvrir un fichier… (Ctrl+P), Rechercher dans les fichiers (Ctrl+Maj+F)", "Recherche par mot entier, casse et expression régulière"] },
  { id: "config", name: "Éditeur de configuration (YAML)", desc: "Saisie guidée pour config.yml, server.properties, .toml… : indentation automatique, validation en direct, fichiers sans extension en .txt.", defaultOn: true, icon: "gear", category: "Minecraft", version: "1.0.0", publisher: "Nexora",
    permissions: ["Lire le contenu du fichier ouvert pour le valider"], contributes: ["YAML : Entrée indente après « clé: » et continue les listes", "Erreurs YAML, clés en double et .properties signalées en direct", "Sauvegarde .nexora-bak avant d’écraser un fichier SFTP"] },
  { id: "mc-studio", name: "Minecraft Developer Studio", desc: "Création de plugins Java (Paper, Spigot, Velocity, BungeeCord) : assistant de projet, Gradle/Maven, compilation, tests et déploiement sur un serveur.", defaultOn: false, status: "planned", icon: "ext", category: "Minecraft", version: "—", publisher: "Nexora", permissions: [], contributes: [] },
  { id: "mc-gui", name: "Minecraft GUI Designer", desc: "Création visuelle de menus en coffre (simple ou double) par glisser-déposer : items, textures, commandes, permissions. Export YAML ou Java.", defaultOn: false, status: "planned", icon: "files", category: "Minecraft", version: "—", publisher: "Nexora", permissions: [], contributes: [] },
  { id: "mc-server", name: "Minecraft Server Manager", desc: "Gestion de serveurs via l’API Pterodactyl : choix du serveur, fichiers, console, analyse des erreurs et des crashs.", defaultOn: false, status: "planned", icon: "server", category: "Minecraft", version: "—", publisher: "Nexora", permissions: [], contributes: [] },
  { id: "mc-security", name: "Minecraft Security Scanner", desc: "Analyse statique de JAR : dépendances, métadonnées et comportements suspects.", defaultOn: false, status: "planned", icon: "bug", category: "Minecraft", version: "—", publisher: "Nexora", permissions: [], contributes: [] },
  { id: "discord", name: "Discord Rich Presence", desc: "Affiche votre activité sur Discord (via l’application Discord ouverte sur ce PC).", defaultOn: false, icon: "chat", category: "Discord", version: "1.0.0", publisher: "Nexora",
    permissions: ["Communiquer avec l’application Discord de ce PC", "Lire le nom du fichier, du projet et le langage (selon vos réglages)"], contributes: ["Commande : Discord : activer/désactiver la présence", "Réglages de confidentialité et aperçu de la présence"] },
  { id: "discord-bot", name: "Discord Bot Studio", desc: "Création de bots Discord : commandes, événements, modules, messages Components V2 et webhooks.", defaultOn: false, status: "planned", icon: "chat", category: "Discord", version: "—", publisher: "Nexora", permissions: [], contributes: [] },
  { id: "github", name: "GitHub", desc: "Dépôts, pull requests, issues et checks sans quitter l’éditeur ; push et rapports simplifiés.", defaultOn: false, status: "planned", icon: "git", category: "GitHub", version: "—", publisher: "Nexora", permissions: [], contributes: [] },
];
/** Espace de travail = dossier local ouvert, sinon serveur SFTP connecté. */
export const wsKey = (root: string | null, sftpId: string | null) => root ?? (sftpId ? "sftp:" + sftpId : null);
export const currentWs = () => wsKey(getDocs().root, getSftp().connected?.id ?? null);
export function extOn(id: string): boolean {
  const s = getSettings(), ws = currentWs();
  return (ws ? s.wsExt[ws]?.[id] : undefined) ?? s.extensions[id] ?? EXTS.find((e) => e.id === id)?.defaultOn ?? false;
}
/** value = null : retire l'exception et revient au réglage global. */
export function setWs(ws: string, id: string, value: boolean | null) {
  const s = getSettings(); const cur = { ...(s.wsExt[ws] ?? {}) };
  if (value === null) delete cur[id]; else cur[id] = value;
  update({ wsExt: { ...s.wsExt, [ws]: cur } });
}
