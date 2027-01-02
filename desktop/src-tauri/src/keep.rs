// Keeping the shop's book: one save at a time and in order, a sensible history
// of earlier copies, full backups written to a file and read back, a second
// copy in a folder the owner chooses, and closing only when the last change is
// on the disk.
//
// A full backup is the same file the page's own Export writes: line 1 is the
// book, then one photograph per line, then a line that says how many there
// were. It is still one plain JSON document, so any version can read it, and a
// large one can be read back a line at a time.

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::collections::BTreeSet;
use std::fs;
use std::io::{BufWriter, Read, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{Emitter, Manager};

pub const BACKUP_FORMAT: &str = "jzd-backup-2";

#[derive(Default)]
pub struct Keep {
    /// Held for the whole of a save. Holds the page load and the number of the
    /// last save written, so an older save that arrives late never replaces a
    /// newer one.
    pub save: Mutex<(String, u64)>,
    /// One backup file is written at a time.
    copying: Mutex<()>,
    closing: AtomicBool,
    page_answered: AtomicBool,
    may_close: AtomicBool,
}

/// True when this save is older than one already written in the same page load.
pub fn out_of_date(last: &mut (String, u64), load: &str, n: u64) -> bool {
    if load.is_empty() {
        return false;
    }
    if last.0 == load && n < last.1 {
        return true;
    }
    *last = (load.to_string(), n);
    false
}

// ---------------------------------------------------------------- earlier copies

/// Which copies of the book to let go. A copy is taken before every change, so
/// keeping only the newest sixty is about an hour of typing. Instead: the last
/// 30, then the last one of each hour for two days, then the last one of each
/// day for 60 days.
pub fn copies_to_drop(names: &[String], now: u64) -> Vec<String> {
    let mut found: Vec<(u64, &String)> = names.iter().filter_map(|n| copy_time(n).map(|t| (t, n))).collect();
    found.sort_by(|a, b| b.cmp(a));
    let (mut hours, mut days) = (BTreeSet::new(), BTreeSet::new());
    let mut drop = Vec::new();
    for (i, (t, name)) in found.iter().enumerate() {
        let age = now.saturating_sub(*t);
        let hour = age < 48 * 3600 && hours.insert(t / 3600);
        let day = age < 60 * 86_400 && days.insert(t / 86_400);
        if i >= 30 && !hour && !day {
            drop.push((*name).clone());
        }
    }
    drop
}

/// The time in `shop-<seconds>.json`; None for any other name.
pub fn copy_time(name: &str) -> Option<u64> {
    name.strip_prefix("shop-")?.strip_suffix(".json").filter(|d| !d.is_empty() && d.len() <= 12 && d.bytes().all(|b| b.is_ascii_digit()))?.parse().ok()
}

/// Names the Restore list may ask for. Nothing else can be read through it.
pub fn is_copy_name(name: &str) -> bool {
    copy_time(name).is_some() || name.strip_prefix("before-restore-").map(|r| copy_time(&format!("shop-{r}")).is_some()).unwrap_or(false)
}

/// Before a restore replaces the book: a copy that ordinary saving never
/// clears away. The last ten are kept.
#[tauri::command(async)]
pub fn db_safety_copy(app: tauri::AppHandle, keep: tauri::State<'_, Keep>) -> Result<String, String> {
    let _one = keep.save.lock().unwrap_or_else(|p| p.into_inner());
    let book = crate::book_path(&app)?;
    if !book.exists() {
        return Ok(String::new());
    }
    let dir = crate::backup_dir(&app)?;
    let name = format!("before-restore-{}.json", crate::stamp());
    let bytes = fs::read(&book).map_err(|e| format!("cannot read the current book: {e}"))?;
    write_checked(&dir.join(&name), &bytes)?;
    let mut old: Vec<String> = fs::read_dir(&dir).map_err(|e| e.to_string())?.filter_map(|e| e.ok()).map(|e| e.file_name().to_string_lossy().to_string()).filter(|n| n.starts_with("before-restore-")).collect();
    old.sort();
    let extra = old.len().saturating_sub(10);
    for n in &old[..extra] {
        let _ = fs::remove_file(dir.join(n));
    }
    Ok(name)
}

fn write_checked(path: &Path, bytes: &[u8]) -> Result<(), String> {
    let result = (|| {
        let mut f = fs::File::create(path).map_err(|e| format!("cannot write {}: {e}", path.display()))?;
        f.write_all(bytes).map_err(|e| format!("cannot write {}: {e}", path.display()))?;
        f.sync_all().map_err(|e| format!("cannot write {}: {e}", path.display()))?;
        if fs::read(path).map_err(|e| e.to_string())? != bytes {
            return Err(format!("{} does not read back as it was written", path.display()));
        }
        Ok(())
    })();
    if result.is_err() {
        let _ = fs::remove_file(path);
    }
    result
}

// ---------------------------------------------------------------- a full backup in a file

/// `<shop>-backup-2026-12-25-1430.json`, or `-daily-` for the automatic copy.
/// The page builds the name (it knows the local time); only this shape is
/// written or cleared away.
pub fn is_backup_name(name: &str) -> bool {
    let Some(stem) = name.strip_suffix(".json") else { return false };
    if stem.len() > 80 || !stem.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-') || stem.starts_with('-') || stem.len() < 23 {
        return false;
    }
    let (kind, when) = stem.split_at(stem.len() - 15);
    (kind.ends_with("-backup-") || kind.ends_with("-daily-"))
        && when.bytes().enumerate().all(|(i, b)| if matches!(i, 4 | 7 | 10) { b == b'-' } else { b.is_ascii_digit() })
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
pub struct Written {
    pub path: String,
    pub bytes: u64,
    pub photos: usize,
    pub missing: Vec<String>,
}

struct HashingWriter<W: Write> {
    inner: W,
    hash: Sha256,
    bytes: u64,
}
impl<W: Write> Write for HashingWriter<W> {
    fn write(&mut self, b: &[u8]) -> std::io::Result<usize> {
        let n = self.inner.write(b)?;
        self.hash.update(&b[..n]);
        self.bytes += n as u64;
        Ok(n)
    }
    fn flush(&mut self) -> std::io::Result<()> {
        self.inner.flush()
    }
}

/// Write the whole shop to one file: aside, flushed to the disk, read back and
/// compared, then given its name. Nothing half-written is ever left under the
/// name of a good backup.
pub fn write_package(folder: &Path, name: &str, book_text: &str, version: &str, photo: &mut dyn FnMut(&str) -> Option<Vec<u8>>) -> Result<Written, String> {
    if !is_backup_name(name) {
        return Err("that is not a name this program gives a backup".into());
    }
    let book: Value = serde_json::from_str(book_text).map_err(|e| format!("the book on this computer cannot be read, so it was not copied: {e}"))?;
    if !book["settings"].is_object() {
        return Err("the book on this computer does not look like a shop book, so it was not copied".into());
    }
    if !folder.is_absolute() {
        return Err("choose a whole folder path, such as E:\\Werksform backups".into());
    }
    if !folder.is_dir() {
        // make the last folder of the path, never a whole path: a drive that is
        // not plugged in must be reported, not recreated somewhere else
        fs::create_dir(folder).map_err(|e| format!("the folder {} is not there (is the drive plugged in?): {e}", folder.display()))?;
    }
    let count = |k: &str| book[k].as_object().map(|m| m.len()).unwrap_or(0);
    let ids: Vec<String> = book["attachments"].as_object().map(|m| m.keys().cloned().collect()).unwrap_or_default();
    let head = json!({"format": BACKUP_FORMAT, "at": shophub::store::now_iso(), "version": version, "shop": book["settings"]["shopName"],
        "counts": {"customers": count("customers"), "vehicles": count("vehicles"), "orders": count("orders"), "attachments": ids.len()}})
    .to_string();
    let fin = folder.join(name);
    let tmp = folder.join(format!("{name}.writing"));
    let mut done = Written { path: fin.display().to_string(), ..Default::default() };
    let result = (|| -> Result<(), String> {
        let bad = |e: std::io::Error| format!("cannot write to {}: {e}", folder.display());
        let file = fs::File::create(&tmp).map_err(bad)?;
        let mut w = HashingWriter { inner: BufWriter::with_capacity(1 << 20, file), hash: Sha256::new(), bytes: 0 };
        // the book on one line, whatever way it was stored
        let line = if book_text.contains('\n') { book.to_string() } else { book_text.to_string() };
        w.write_all(head[..head.len() - 1].as_bytes()).map_err(bad)?;
        w.write_all(b",\"book\":").map_err(bad)?;
        w.write_all(line.as_bytes()).map_err(bad)?;
        w.write_all(b",\"files\":{\n").map_err(bad)?;
        for id in &ids {
            match if crate::safe_att_id(id) { photo(id) } else { None } {
                Some(bytes) => {
                    let sep = if done.photos == 0 { "" } else { ",\n" };
                    w.write_all(format!("{sep}\"{id}\":\"{}\"", crate::b64_encode(&bytes)).as_bytes()).map_err(bad)?;
                    done.photos += 1;
                }
                None => done.missing.push(id.clone()),
            }
        }
        w.write_all(format!("\n}},\"end\":{{\"files\":{}}}}}\n", done.photos).as_bytes()).map_err(bad)?;
        w.flush().map_err(bad)?;
        w.inner.get_ref().sync_all().map_err(bad)?;
        done.bytes = w.bytes;
        let meant = w.hash.clone().finalize();
        drop(w);
        // read it back off the disk
        let mut f = fs::File::open(&tmp).map_err(bad)?;
        let mut hash = Sha256::new();
        let mut buf = vec![0u8; 1 << 20];
        loop {
            let n = f.read(&mut buf).map_err(bad)?;
            if n == 0 {
                break;
            }
            hash.update(&buf[..n]);
        }
        if hash.finalize() != meant {
            return Err(format!("the copy in {} does not read back as it was written", folder.display()));
        }
        drop(f);
        fs::rename(&tmp, &fin).map_err(bad)
    })();
    if let Err(e) = result {
        let _ = fs::remove_file(&tmp);
        return Err(e);
    }
    Ok(done)
}

/// Clear away the oldest automatic copies of this shop. Only files this
/// program named, only the `-daily-` ones, and only after a good copy landed.
pub fn thin_daily(folder: &Path, just_written: &str, keep: usize) {
    let prefix = &just_written[..just_written.len().saturating_sub(20)];
    let Ok(rd) = fs::read_dir(folder) else { return };
    let mut mine: Vec<String> = rd.filter_map(|e| e.ok()).map(|e| e.file_name().to_string_lossy().to_string()).filter(|n| is_backup_name(n) && n.starts_with(prefix) && n.len() == just_written.len() && prefix.ends_with("-daily-")).collect();
    mine.sort();
    // the name ends in 2026-12-22-0900.json: everything before the last 10 letters is the day
    let day = |n: &str| n[..n.len() - 10].to_string();
    let today = day(just_written);
    let mut days: Vec<String> = mine.iter().map(|n| day(n)).collect();
    days.dedup();
    let kept = &days[days.len().saturating_sub(keep.max(1))..];
    for (i, n) in mine.iter().enumerate() {
        let d = day(n);
        let same_day_after = mine[i + 1..].iter().filter(|x| day(x) == d).count();
        // a past day keeps its last copy, today its last three
        let enough = if d == today { 3 } else { 1 };
        if !kept.contains(&d) || same_day_after >= enough {
            let _ = fs::remove_file(folder.join(n));
        }
    }
}

fn write_now(app: &tauri::AppHandle, folder: &str, name: &str) -> Result<Written, String> {
    let keep = app.state::<Keep>();
    let _one = keep.copying.lock().unwrap_or_else(|p| p.into_inner());
    let state = app.state::<crate::sync::SyncState>();
    let text = if state.mode(&crate::data_dir(app)?) == "local" {
        let _saving = keep.save.lock().unwrap_or_else(|p| p.into_inner());
        fs::read_to_string(crate::book_path(app)?).map_err(|e| format!("cannot read the book: {e}"))?
    } else {
        state.shell()?.sync.copy_book()?.filter(|t| !t.is_empty()).ok_or("this computer does not have the shop's book yet")?
    };
    let shell = state.shell.clone();
    write_package(Path::new(folder.trim()), name, &text, env!("CARGO_PKG_VERSION"), &mut |id| crate::att_bytes(app, shell.clone(), id).ok())
}

/// Export, and "Back up now to…": one full backup in a folder. An empty folder
/// means this computer's Downloads.
#[tauri::command(async)]
pub fn backup_write(app: tauri::AppHandle, folder: String, name: String) -> Result<Written, String> {
    let folder = if folder.trim().is_empty() {
        app.path().download_dir().map_err(|e| format!("cannot find the Downloads folder: {e}"))?.display().to_string()
    } else {
        folder
    };
    write_now(&app, &folder, &name)
}

/// Places worth offering: OneDrive when it is set up, and any other drive.
#[tauri::command(async)]
pub fn backup_places() -> Vec<Value> {
    let mut out: Vec<Value> = Vec::new();
    for key in ["OneDriveConsumer", "OneDriveCommercial", "OneDrive"] {
        if let Ok(p) = std::env::var(key) {
            if !p.is_empty() && Path::new(&p).is_dir() {
                let path = Path::new(&p).join("Werksform backups").display().to_string();
                if !out.iter().any(|o| o["path"] == path.as_str()) {
                    out.push(json!({"label": "OneDrive", "path": path}));
                }
            }
        }
    }
    if cfg!(windows) {
        for d in 'D'..='Z' {
            if Path::new(&format!("{d}:\\")).is_dir() {
                out.push(json!({"label": format!("Drive {d}:"), "path": format!("{d}:\\Werksform backups")}));
            }
        }
    }
    out
}

// ---------------------------------------------------------------- the second copy

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default, rename_all = "camelCase")]
pub struct SecondCopy {
    pub folder: String,
    pub keep: usize,
    pub last_ok_at: String,
    pub last: Option<Written>,
    pub failed_at: String,
    pub error: String,
}

/// Kept beside the book, not in it: the folder belongs to this computer.
fn second_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    Ok(crate::data_dir(app)?.join("second-copy.json"))
}

fn second_read(app: &tauri::AppHandle) -> Result<SecondCopy, String> {
    match fs::read_to_string(second_path(app)?) {
        Ok(t) => serde_json::from_str(&t).map_err(|e| format!("the second copy's settings cannot be read: {e}")),
        // never set up. Anything else is a fault to show, not "switched off"
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(SecondCopy::default()),
        Err(e) => Err(format!("the second copy's settings cannot be read: {e}")),
    }
}

fn second_write(app: &tauri::AppHandle, c: &SecondCopy) -> Result<(), String> {
    let p = second_path(app)?;
    let tmp = p.with_extension("json.writing");
    // on the disk before it replaces the old one: a power cut otherwise leaves an empty file
    let mut f = fs::File::create(&tmp).map_err(|e| e.to_string())?;
    f.write_all(&serde_json::to_vec_pretty(c).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    f.sync_all().map_err(|e| e.to_string())?;
    drop(f);
    fs::rename(&tmp, &p).map_err(|e| e.to_string())
}

#[tauri::command(async)]
pub fn second_copy_status(app: tauri::AppHandle) -> Result<SecondCopy, String> {
    second_read(&app)
}

/// An empty folder switches it off. Copies already made are left alone.
#[tauri::command(async)]
pub fn second_copy_set(app: tauri::AppHandle, folder: String, keep: usize) -> Result<SecondCopy, String> {
    let folder = folder.trim().to_string();
    if !folder.is_empty() && !Path::new(&folder).is_absolute() {
        return Err("Type the whole folder path, such as E:\\Werksform backups.".into());
    }
    let mut c = second_read(&app).unwrap_or_default();
    if c.folder != folder {
        c = SecondCopy { folder, ..Default::default() };
    }
    c.keep = keep.clamp(1, 60);
    second_write(&app, &c)?;
    Ok(c)
}

/// One dated full backup into the chosen folder. What happened is written down
/// either way, so a copy that has been failing for a week says so.
#[tauri::command(async)]
pub fn second_copy_run(app: tauri::AppHandle, name: String) -> Result<SecondCopy, String> {
    let mut c = second_read(&app)?;
    if c.folder.is_empty() {
        return Err("no folder has been chosen for the second copy".into());
    }
    match write_now(&app, &c.folder, &name) {
        Ok(w) => {
            thin_daily(Path::new(&c.folder), &name, c.keep);
            c.last_ok_at = shophub::store::now_iso();
            c.last = Some(w);
            c.failed_at.clear();
            c.error.clear();
        }
        Err(e) => {
            c.failed_at = shophub::store::now_iso();
            c.error = e;
        }
    }
    second_write(&app, &c)?;
    Ok(c)
}

// ---------------------------------------------------------------- closing

/// Ask the page to finish saving, then close (or quit). The window is only
/// held while the page answers: a page that is stuck does not trap anyone.
pub fn close_when_saved(app: &tauri::AppHandle, quit: bool) {
    let keep = app.state::<Keep>();
    if keep.closing.swap(true, Ordering::SeqCst) {
        // already closing. If it is waiting on a question, a second press on
        // the X must lead to that question, not look like nothing happened.
        if keep.page_answered.load(Ordering::SeqCst) {
            crate::show_main_window(app);
        }
        return;
    }
    keep.page_answered.store(false, Ordering::SeqCst);
    let _ = app.emit("closing", json!({"quit": quit}));
    let app = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(3));
        let keep = app.state::<Keep>();
        if keep.closing.load(Ordering::SeqCst) && !keep.page_answered.load(Ordering::SeqCst) {
            finish(&app, quit);
        }
    });
}

pub fn may_close(app: &tauri::AppHandle) -> bool {
    app.state::<Keep>().may_close.load(Ordering::SeqCst)
}

fn finish(app: &tauri::AppHandle, quit: bool) {
    let keep = app.state::<Keep>();
    keep.may_close.store(true, Ordering::SeqCst);
    // a save that has started always finishes
    drop(keep.save.lock().unwrap_or_else(|p| p.into_inner()));
    if quit {
        if let Some(s) = app.state::<crate::sync::SyncState>().shell.clone() {
            s.sync.shutdown();
        }
        app.exit(0);
    } else if let Some(w) = app.get_webview_window("main") {
        let _ = w.destroy();
    }
}

/// The page's answers to "closing": "wait" (it is saving), "ask" (it is
/// asking the person, so the window is shown), "stay" (the person chose not to close), "close".
#[tauri::command(async)]
pub fn close_answer(app: tauri::AppHandle, keep: tauri::State<'_, Keep>, answer: String, quit: bool) {
    keep.page_answered.store(true, Ordering::SeqCst);
    match answer.as_str() {
        "close" => finish(&app, quit),
        "stay" => {
            keep.closing.store(false, Ordering::SeqCst);
            crate::show_main_window(&app);
        }
        // the window may be hidden, and a question nobody can see is never answered
        "ask" => crate::show_main_window(&app),
        _ => {}
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tmp(tag: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("jzdkeep-{tag}-{}-{}", std::process::id(), shophub::util::rand_hex(4)));
        fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn a_late_older_save_never_replaces_a_newer_one() {
        let mut last = Default::default();
        assert!(!out_of_date(&mut last, "load1", 1));
        assert!(!out_of_date(&mut last, "load1", 3));
        assert!(out_of_date(&mut last, "load1", 2));
        assert!(!out_of_date(&mut last, "load2", 1), "a new page starts its own count");
        assert!(!out_of_date(&mut last, "", 0), "a page that does not count is always written");
    }

    #[test]
    fn a_day_of_typing_does_not_push_out_last_week() {
        let now = 1_800_000_000u64;
        let mut names: Vec<String> = Vec::new();
        // ten working days, a save every 20 seconds for eight hours
        for d in 0..10u64 {
            for s in 0..1440u64 {
                names.push(format!("shop-{}.json", now - d * 86_400 - s * 20));
            }
        }
        names.push("before-restore-1.json".into());
        names.push("notes.txt".into());
        let gone: BTreeSet<String> = copies_to_drop(&names, now).into_iter().collect();
        let left: Vec<&String> = names.iter().filter(|n| !gone.contains(*n)).collect();
        assert!(left.len() < 80, "{}", left.len());
        assert!(left.iter().any(|n| copy_time(n).map(|t| t < now - 8 * 86_400).unwrap_or(false)), "more than a week back is still there");
        assert!(left.contains(&&format!("shop-{now}.json")), "the newest always stays");
        assert!(!gone.contains("before-restore-1.json") && !gone.contains("notes.txt"));
    }

    #[test]
    fn only_this_programs_names_are_read_or_written() {
        for ok in ["shop-1700000000.json", "before-restore-1700000000.json"] {
            assert!(is_copy_name(ok), "{ok}");
        }
        for bad in ["../shop.json", "C:x.json", "shop-1.json/..", "shop-.json", "shop-1e.json", "before-restore-x.json", "shop.json", ""] {
            assert!(!is_copy_name(bad), "{bad}");
        }
        for ok in ["werksform-backup-2026-12-25-1430.json", "a-daily-2026-01-02-0000.json"] {
            assert!(is_backup_name(ok), "{ok}");
        }
        for bad in ["x.json", "werksform-backup-2026-12-25.json", "../a-backup-2026-12-25-1430.json", "a-backup-2026-12-25-1430.exe", "A-backup-2026-12-25-1430.json", "a-notes-2026-12-25-1430.json"] {
            assert!(!is_backup_name(bad), "{bad}");
        }
    }

    #[test]
    fn a_full_backup_is_one_json_file_that_reads_back_whole() {
        let d = tmp("pkg");
        let book = json!({"settings": {"shopName": "Dale's \"Garage\""}, "customers": {"c1": {}}, "attachments": {"att-1": {}, "att-2": {}, "att-3": {}, "../x": {}}});
        let name = "dale-backup-2026-12-25-1430.json";
        let w = write_package(&d.join("Werksform backups"), name, &book.to_string(), "2.11.0", &mut |id| if id == "att-2" { None } else { Some(id.as_bytes().to_vec()) }).unwrap();
        assert_eq!((w.photos, w.missing.len()), (2, 2));
        let text = fs::read_to_string(&w.path).unwrap();
        assert_eq!(text.len() as u64, w.bytes);
        let v: Value = serde_json::from_str(&text).unwrap();
        assert_eq!(v["book"], book);
        assert_eq!(v["format"], BACKUP_FORMAT);
        assert_eq!(v["files"], json!({"att-1": crate::b64_encode(b"att-1"), "att-3": crate::b64_encode(b"att-3")}));
        assert_eq!(v["end"]["files"], 2);
        assert_eq!(fs::read_dir(d.join("Werksform backups")).unwrap().count(), 1, "nothing half-written is left");
        // no photographs at all is still valid JSON
        let w = write_package(&d, name, r#"{"settings":{}}"#, "2.11.0", &mut |_| None).unwrap();
        assert!(serde_json::from_str::<Value>(&fs::read_to_string(w.path).unwrap()).is_ok());
        fs::remove_dir_all(&d).ok();
    }

    #[test]
    fn a_missing_drive_or_a_damaged_book_is_an_error_and_leaves_nothing() {
        let d = tmp("bad");
        let name = "x-daily-2026-12-25-1430.json";
        let e = write_package(&d.join("gone").join("deeper"), name, r#"{"settings":{}}"#, "", &mut |_| None).unwrap_err();
        assert!(e.contains("is not there"), "{e}");
        for bad in ["{\"settings\":{", "[]", "{}"] {
            assert!(write_package(&d, name, bad, "", &mut |_| None).is_err(), "{bad}");
        }
        assert!(write_package(Path::new("relative"), name, r#"{"settings":{}}"#, "", &mut |_| None).is_err());
        assert_eq!(fs::read_dir(&d).unwrap().count(), 0);
        fs::remove_dir_all(&d).ok();
    }

    #[test]
    fn thinning_the_second_copy_touches_nothing_else() {
        let d = tmp("thin");
        for n in ["shop-daily-2026-12-20-0900.json", "shop-daily-2026-12-21-0900.json", "shop-daily-2026-12-22-0900.json", "shop-backup-2026-12-01-0900.json", "other-daily-2026-01-01-0900.json", "taxes.json"] {
            fs::write(d.join(n), "x").unwrap();
        }
        thin_daily(&d, "shop-daily-2026-12-22-0900.json", 2);
        let mut left: Vec<String> = fs::read_dir(&d).unwrap().map(|e| e.unwrap().file_name().to_string_lossy().to_string()).collect();
        left.sort();
        assert_eq!(left, ["other-daily-2026-01-01-0900.json", "shop-backup-2026-12-01-0900.json", "shop-daily-2026-12-21-0900.json", "shop-daily-2026-12-22-0900.json", "taxes.json"]);
        fs::remove_dir_all(&d).ok();
    }

    #[test]
    fn several_copies_a_day_do_not_push_out_last_week() {
        let d = tmp("thinday");
        for n in ["20-0900", "21-0900", "21-1500", "22-0900", "22-1000", "22-1100", "22-1200"] {
            fs::write(d.join(format!("shop-daily-2026-12-{n}.json")), "x").unwrap();
        }
        thin_daily(&d, "shop-daily-2026-12-22-1200.json", 3);
        let mut left: Vec<String> = fs::read_dir(&d).unwrap().map(|e| e.unwrap().file_name().to_string_lossy()[19..26].to_string()).collect();
        left.sort();
        assert_eq!(left, ["20-0900", "21-1500", "22-1000", "22-1100", "22-1200"]);
        fs::remove_dir_all(&d).ok();
    }
}
