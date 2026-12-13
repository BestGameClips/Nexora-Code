# Publier une version (100 % GitHub)

1. **Notes** : sur GitHub, ouvrez `RELEASE_NOTES.md`, cliquez sur le crayon, écrivez les nouveautés (Markdown) et validez.
2. **Lancer** : onglet **Actions** → **release** → **Run workflow** → saisissez le numéro (ex. `0.9.0`) → **Run workflow**.
3. GitHub fait tout : numéro de version, compilation, installateur signé, `latest.json`, **Nexora-Code-Setup.exe**, zip portable, release avec vos notes.
4. Les applications installées proposent la mise à jour au prochain démarrage (numéro supérieur à celui installé).

## Télécharger la dernière version (lien qui ne change jamais)
https://github.com/BestGameClips/Nexora-Code/releases/latest/download/Nexora-Code-Setup.exe

Prérequis (une seule fois) : secrets `TAURI_SIGNING_PRIVATE_KEY` et `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`, et la clé publique dans `src-tauri/tauri.conf.json` (`plugins.updater.pubkey`).

## Identifiant Discord (une seule fois)
Sur GitHub : Settings > Secrets and variables > Actions > onglet Variables > New repository variable : nom `DISCORD_APP_ID`, valeur = Application ID (chiffres). Il est intégré à la compilation et n’est plus modifiable dans l’application.
