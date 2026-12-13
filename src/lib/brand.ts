/** Identité du produit : un seul endroit à modifier pour renommer l'application. */
export const NAME = "Nexora Code";
export const SHORT = "Nexora";
export const STUDIO = "Nexora Code Studio";
export const SLOGAN = "Imagine. Code. Create.";
export const REPO_URL = "https://github.com/BestGameClips/Nexora-Code";
/** Identifiant d'application Discord : intégré à la compilation (variable GitHub DISCORD_APP_ID) ou renseigné ici. Aucun réglage utilisateur. */
const BUILT_IN_DISCORD_ID = "";
export const DISCORD_APP_ID: string = String(import.meta.env.VITE_DISCORD_APP_ID ?? "").replace(/\D/g, "").slice(0, 24) || BUILT_IN_DISCORD_ID;
