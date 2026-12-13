#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use std::{fs, io::ErrorKind, path::PathBuf};
use serde::Serialize;
use std::sync::Mutex;
mod discord;
mod sftp;
use tauri::{Manager, State};

struct Root(Mutex<Option<PathBuf>>);
#[derive(Serialize)]
struct Entry { name: String, path: String, is_dir: bool }

fn clean(p: &std::path::Path) -> String { let s = p.to_string_lossy().to_string(); s.strip_prefix(r"\\?\").map(str::to_string).unwrap_or(s) }

/// Refuse tout chemin hors du dossier ouvert (anti-traversée, liens symboliques résolus).
fn check(state: &State<'_, Root>, p: &str) -> Result<PathBuf, String> {
    let root = state.0.lock().map_err(|e| e.to_string())?.clone().ok_or("Aucun dossier ouvert")?;
    let full = fs::canonicalize(p).map_err(|e| format!("Chemin invalide : {e}"))?;
    if full.starts_with(&root) { Ok(full) } else { Err("Accès refusé : en dehors du dossier ouvert".into()) }
}

#[tauri::command]
async fn set_root(state: State<'_, Root>, path: String) -> Result<(), String> {
    let c = fs::canonicalize(&path).map_err(|e| e.to_string())?;
    if !c.is_dir() { return Err("Ce n'est pas un dossier".into()); }
    *state.0.lock().map_err(|e| e.to_string())? = Some(c); Ok(())
}

#[tauri::command]
async fn list_dir(state: State<'_, Root>, path: String) -> Result<Vec<Entry>, String> {
    let dir = check(&state, &path)?;
    let mut out = Vec::new();
    for e in fs::read_dir(dir).map_err(|e| e.to_string())?.flatten() {
        let is_dir = e.file_type().map(|t| t.is_dir()).unwrap_or(false);
        out.push(Entry { name: e.file_name().to_string_lossy().to_string(), path: clean(&e.path()), is_dir });
    }
    Ok(out)
}

#[tauri::command]
async fn read_file(state: State<'_, Root>, path: String) -> Result<String, String> {
    let f = check(&state, &path)?;
    if fs::metadata(&f).map_err(|e| e.to_string())?.len() > 5_000_000 { return Err("Fichier trop volumineux (> 5 Mo)".into()); }
    String::from_utf8(fs::read(&f).map_err(|e| e.to_string())?).map_err(|_| "Fichier non texte (UTF-8 requis)".to_string())
}

/// Écriture atomique : fichier temporaire voisin puis renommage.
#[tauri::command]
async fn write_file(state: State<'_, Root>, path: String, content: String) -> Result<(), String> {
    let f = check(&state, &path)?;
    let mut tmp = f.clone().into_os_string(); tmp.push(".rustide-tmp");
    let tmp = PathBuf::from(tmp);
    fs::write(&tmp, content).map_err(|e| e.to_string())?;
    fs::rename(&tmp, &f).map_err(|e| { let _ = fs::remove_file(&tmp); e.to_string() })
}

/// Mode portable : si `portable.flag` est à côté de l'exe, les données vont dans `data/`.
fn config_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    if let Some(dir) = std::env::current_exe().ok().and_then(|e| e.parent().map(|p| p.to_path_buf())) {
        if dir.join("portable.flag").exists() { return Ok(dir.join("data")); }
    }
    app.path().app_config_dir().map_err(|e| e.to_string())
}

#[tauri::command]
fn load_settings(app: tauri::AppHandle) -> Result<Option<String>, String> {
    match fs::read_to_string(config_dir(&app)?.join("settings.json")) {
        Ok(s) => Ok(Some(s)),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
fn save_settings(app: tauri::AppHandle, json: String) -> Result<(), String> {
    serde_json::from_str::<serde_json::Value>(&json).map_err(|e| format!("JSON invalide : {e}"))?;
    let dir = config_dir(&app)?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let (file, tmp, bak) = (dir.join("settings.json"), dir.join("settings.json.tmp"), dir.join("settings.json.bak"));
    if file.exists() { let _ = fs::copy(&file, &bak); }
    fs::write(&tmp, json).map_err(|e| e.to_string())?;
    fs::rename(&tmp, &file).map_err(|e| e.to_string())
}

#[tauri::command]
async fn create_file(state: State<'_, Root>, dir: String, name: String) -> Result<String, String> {
    let d = check(&state, &dir)?;
    if name.is_empty() || name == "." || name == ".." || name.contains(|c: char| matches!(c, '/' | '\\' | ':')) { return Err("Nom de fichier invalide".into()); }
    let p = d.join(&name);
    fs::OpenOptions::new().write(true).create_new(true).open(&p)
        .map_err(|e| if e.kind() == ErrorKind::AlreadyExists { "Ce fichier existe déjà".to_string() } else { e.to_string() })?;
    Ok(clean(&p))
}

fn valid_name(n: &str) -> Result<(), String> {
    if n.is_empty() || n == "." || n == ".." || n.contains(|c: char| matches!(c, '/' | '\\' | ':' | '\0')) { Err("Nom invalide".into()) } else { Ok(()) }
}

#[tauri::command]
async fn fs_mkdir(state: State<'_, Root>, dir: String, name: String) -> Result<(), String> {
    valid_name(&name)?;
    let d = check(&state, &dir)?;
    fs::create_dir(d.join(&name)).map_err(|e| if e.kind() == ErrorKind::AlreadyExists { "Ce nom existe déjà".to_string() } else { e.to_string() })
}

#[tauri::command]
async fn fs_rename(state: State<'_, Root>, path: String, new_name: String) -> Result<String, String> {
    valid_name(&new_name)?;
    let p = check(&state, &path)?;
    let dest = p.parent().ok_or("Chemin invalide")?.join(&new_name);
    if dest.exists() { return Err("Ce nom existe déjà".into()); }
    fs::rename(&p, &dest).map_err(|e| e.to_string())?;
    Ok(clean(&dest))
}

/// Met à la corbeille (récupérable) ; le dossier racine ouvert ne peut pas être supprimé.
#[tauri::command]
async fn fs_trash(state: State<'_, Root>, path: String) -> Result<(), String> {
    let p = check(&state, &path)?;
    if state.0.lock().map_err(|e| e.to_string())?.as_ref() == Some(&p) { return Err("Impossible de supprimer le dossier ouvert".into()); }
    trash::delete(&p).map_err(|e| e.to_string())
}

#[cfg(windows)]
fn reveal(p: &str) -> Result<(), String> {
    use std::os::windows::process::CommandExt;
    std::process::Command::new("explorer").raw_arg(format!("/select,\"{}\"", p)).spawn().map(|_| ()).map_err(|e| e.to_string())
}
#[cfg(not(windows))]
fn reveal(_: &str) -> Result<(), String> { Err("Disponible uniquement sous Windows".into()) }

#[tauri::command]
async fn fs_reveal(state: State<'_, Root>, path: String) -> Result<(), String> { reveal(&clean(&check(&state, &path)?)) }

fn copy_rec(src: &std::path::Path, dst: &std::path::Path) -> std::io::Result<()> {
    let ft = fs::symlink_metadata(src)?.file_type();
    if ft.is_symlink() { return Ok(()); }
    if ft.is_dir() {
        fs::create_dir_all(dst)?;
        for e in fs::read_dir(src)? { let e = e?; copy_rec(&e.path(), &dst.join(e.file_name()))?; }
        Ok(())
    } else { fs::copy(src, dst).map(|_| ()) }
}
fn free_name(dir: &std::path::Path, name: &str) -> PathBuf {
    let mut p = dir.join(name); let mut i = 1;
    while p.exists() {
        let (stem, ext) = match name.rsplit_once('.') { Some((s, e)) if !s.is_empty() => (s.to_string(), format!(".{e}")), _ => (name.to_string(), String::new()) };
        p = dir.join(format!("{stem} (copie {i}){ext}")); i += 1;
    }
    p
}

/// Copie un fichier ou dossier du dossier ouvert vers un autre dossier du dossier ouvert (jamais d'écrasement).
#[tauri::command]
async fn fs_copy(state: State<'_, Root>, src: String, dir: String) -> Result<String, String> {
    let (s, d) = (check(&state, &src)?, check(&state, &dir)?);
    if !d.is_dir() { return Err("Destination invalide".into()); }
    if s.is_dir() && d.starts_with(&s) { return Err("Impossible de copier un dossier dans lui-même".into()); }
    let name = s.file_name().ok_or("Nom invalide")?.to_string_lossy().to_string();
    let dest = free_name(&d, &name);
    copy_rec(&s, &dest).map_err(|e| e.to_string())?;
    Ok(clean(&dest))
}

#[tauri::command]
async fn fs_move(state: State<'_, Root>, src: String, dir: String) -> Result<String, String> {
    let (s, d) = (check(&state, &src)?, check(&state, &dir)?);
    if !d.is_dir() { return Err("Destination invalide".into()); }
    if s.is_dir() && d.starts_with(&s) { return Err("Impossible de déplacer un dossier dans lui-même".into()); }
    let dest = d.join(s.file_name().ok_or("Nom invalide")?);
    if dest.exists() { return Err("Ce nom existe déjà".into()); }
    fs::rename(&s, &dest).map_err(|e| e.to_string())?;
    Ok(clean(&dest))
}

/// Vrai si `portable.flag` est à côté de l'exécutable (pas de mise à jour automatique dans ce mode).
#[tauri::command]
fn is_portable() -> bool {
    std::env::current_exe().ok().and_then(|e| e.parent().map(|p| p.join("portable.flag").exists())).unwrap_or(false)
}

#[cfg(windows)]
fn open_in_browser(url: &str) -> Result<(), String> {
    std::process::Command::new("rundll32").args(["url.dll,FileProtocolHandler", url]).spawn().map(|_| ()).map_err(|e| e.to_string())
}
#[cfg(not(windows))]
fn open_in_browser(_: &str) -> Result<(), String> { Err("Disponible uniquement sous Windows".into()) }

/// N'ouvre que des adresses GitHub (pages de publication).
#[tauri::command]
async fn open_url(url: String) -> Result<(), String> {
    if !url.starts_with("https://github.com/") || url.chars().any(|c| c.is_control() || c == ' ') { return Err("Adresse refusée".into()); }
    open_in_browser(&url)
}

const SKIP_DIRS: [&str; 7] = [".git", "node_modules", "target", "dist", ".next", "__pycache__", "releases"];

fn walk_files(root: &std::path::Path, cap: usize) -> Vec<PathBuf> {
    let (mut out, mut stack) = (Vec::new(), vec![root.to_path_buf()]);
    while let Some(d) = stack.pop() {
        let Ok(rd) = fs::read_dir(&d) else { continue };
        for e in rd.flatten() {
            let Ok(ft) = e.file_type() else { continue };
            if ft.is_symlink() { continue; }
            if ft.is_dir() {
                let name = e.file_name().to_string_lossy().to_string();
                if !SKIP_DIRS.contains(&name.as_str()) { stack.push(e.path()); }
            } else { out.push(e.path()); if out.len() >= cap { return out; } }
        }
    }
    out
}

fn open_root(state: &State<'_, Root>) -> Result<PathBuf, String> {
    Ok(state.0.lock().map_err(|e| e.to_string())?.clone().ok_or("Aucun dossier ouvert")?)
}

/// Liste des fichiers du dossier ouvert (chemins relatifs) pour l'ouverture rapide Ctrl+P.
#[tauri::command]
async fn list_files(state: State<'_, Root>) -> Result<Vec<String>, String> {
    let root = open_root(&state)?;
    tauri::async_runtime::spawn_blocking(move || {
        walk_files(&root, 20_000).into_iter().filter_map(|p| p.strip_prefix(&root).ok().map(|r| r.to_string_lossy().replace('\\', "/"))).collect::<Vec<_>>()
    }).await.map_err(|e| e.to_string())
}

#[derive(Serialize)]
struct Hit { path: String, rel: String, line: u32, col: u32, text: String }
#[derive(Serialize)]
struct SearchOut { hits: Vec<Hit>, files: u32, truncated: bool }

/// Recherche de texte dans le dossier ouvert (fichiers texte < 2 Mo, binaires et dossiers générés ignorés).
#[tauri::command]
async fn search_text(state: State<'_, Root>, query: String, case_sensitive: bool, whole_word: bool, use_regex: bool) -> Result<SearchOut, String> {
    if query.is_empty() { return Ok(SearchOut { hits: vec![], files: 0, truncated: false }); }
    let root = open_root(&state)?;
    let pat = if use_regex { query } else { regex::escape(&query) };
    let pat = if whole_word { format!(r"\b(?:{pat})\b") } else { pat };
    let re = regex::RegexBuilder::new(&pat).case_insensitive(!case_sensitive).build().map_err(|e| format!("Expression invalide : {e}"))?;
    tauri::async_runtime::spawn_blocking(move || {
        let (mut hits, mut files, mut truncated) = (Vec::new(), 0u32, false);
        'outer: for p in walk_files(&root, 50_000) {
            let Ok(meta) = fs::metadata(&p) else { continue };
            if meta.len() > 2_000_000 { continue; }
            let Ok(bytes) = fs::read(&p) else { continue };
            if bytes[..bytes.len().min(8192)].contains(&0) { continue; }
            let text = String::from_utf8_lossy(&bytes);
            let mut found = false;
            for (i, line) in text.lines().enumerate() {
                if let Some(m) = re.find(line) {
                    found = true;
                    hits.push(Hit { path: clean(&p), rel: clean(p.strip_prefix(&root).unwrap_or(&p)).replace('\\', "/"), line: i as u32 + 1, col: line[..m.start()].chars().count() as u32 + 1, text: line.trim().chars().take(200).collect() });
                    if hits.len() >= 2000 { truncated = true; files += 1; break 'outer; }
                }
            }
            if found { files += 1; }
        }
        SearchOut { hits, files, truncated }
    }).await.map_err(|e| e.to_string())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_process::init())
        .manage(Root(Mutex::new(None)))
        .manage(discord::DiscordState(Mutex::new(None)))
        .manage(sftp::TransferState::default())
        .manage(sftp::SftpState::default())
        .setup(|_app| {
            #[cfg(windows)]
            if let Some(w) = _app.get_webview_window("main") {
                // Échoue silencieusement sous Windows 10 : le CSS reste opaque par défaut.
                let _ = window_vibrancy::apply_mica(&w, None);
            }
            // Mises à jour : un échec (clé absente ou invalide) ne doit jamais empêcher l'application de démarrer.
            let _ = _app.handle().plugin(tauri_plugin_updater::Builder::new().build());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![load_settings, save_settings, set_root, list_dir, read_file, write_file, create_file, sftp::profiles_list, sftp::profile_save, sftp::profile_delete, sftp::host_forget, sftp::sftp_connect, sftp::sftp_disconnect, sftp::sftp_list, sftp::sftp_read, sftp::sftp_write, fs_copy, fs_move, is_portable, open_url, list_files, search_text, sftp::sftp_upload, sftp::sftp_download, sftp::transfer_cancel, sftp::local_walk, sftp::local_mkdir_all, sftp::sftp_mkdir_p, fs_mkdir, fs_rename, fs_trash, fs_reveal, sftp::ssh_config_import, sftp::sftp_create_file, sftp::sftp_mkdir, sftp::sftp_rename, sftp::sftp_remove, discord::discord_connect, discord::discord_update, discord::discord_disconnect])
        .run(tauri::generate_context!())
        .expect("erreur au lancement de l'application");
}
