//! Shop Hub backups.
//!
//! A backup is a folder: every field with its revision, the shop's identity,
//! the paired devices (never their secrets), the photographs, and a manifest
//! with a SHA-256 of every file and of the whole book. Verifying a backup
//! rebuilds the book from the backup itself and checks it against the manifest,
//! so "verified" means "this can actually be restored", not "the files exist".

use crate::flat;
use crate::store::{now_iso, HubStore};
use crate::util;
use serde_json::{json, Value};
use std::path::{Path, PathBuf};

pub fn backups_dir(store: &HubStore) -> PathBuf {
    store.dir().parent().map(|p| p.join("hub-backups")).unwrap_or_else(|| store.dir().join("backups"))
}

fn write_file(path: &Path, bytes: &[u8]) -> Result<(), String> {
    use std::io::Write;
    let mut f = std::fs::File::create(path).map_err(|e| format!("cannot write {}: {e}", path.display()))?;
    f.write_all(bytes).map_err(|e| e.to_string())?;
    f.sync_all().map_err(|e| e.to_string())
}

/// The book held by the rows of a dump.
fn book_of(rows: &[Value]) -> Value {
    let leaves: flat::Leaves = rows.iter().filter_map(|r| Some((r["p"].as_str()?.to_string(), r["rec"].get("v")?.clone()))).collect();
    flat::unflatten(leaves.iter())
}

/// The name of a backup still being written. Only a finished, checked one gets
/// its real name, so a backup that failed can never be taken for one.
const MAKING: &str = "making-";

/// Make a backup and prove it. A photo that cannot be read does not stop it:
/// the book and every other photo are saved, and the result says what is missing.
pub fn create(store: &HubStore, reason: &str) -> Result<Value, String> {
    static ONE_AT_A_TIME: std::sync::Mutex<()> = std::sync::Mutex::new(());
    let _one = ONE_AT_A_TIME.lock().unwrap_or_else(|p| p.into_inner());
    let all = backups_dir(store);
    // left behind when the computer went off in the middle of one
    for f in std::fs::read_dir(&all).into_iter().flatten().filter_map(|f| f.ok()) {
        if f.file_name().to_string_lossy().starts_with(MAKING) {
            let _ = std::fs::remove_dir_all(f.path());
        }
    }
    let making = all.join(format!("{MAKING}{}", util::rand_hex(4)));
    let made = write_backup(store, reason, &making);
    if made.is_err() {
        let _ = std::fs::remove_dir_all(&making);
    } else {
        rotate(store);
    }
    made
}

fn write_backup(store: &HubStore, reason: &str, dir: &Path) -> Result<Value, String> {
    let reason: String = reason.chars().filter(|c| c.is_ascii_alphanumeric() || *c == '-').take(30).collect();
    let stamp = now_iso().replace(':', "").replace('-', "");
    let name = format!("{stamp}-{reason}-{}", util::rand_hex(2));
    std::fs::create_dir_all(dir.join("attachments")).map_err(|e| e.to_string())?;
    let rows = store.dump()?;
    let mut lines = String::new();
    for r in &rows {
        lines.push_str(&r.to_string());
        lines.push('\n');
    }
    // The book is rebuilt from the rows just written, never read again from the
    // store: a change saved between two reads would make a good backup look bad.
    let book = book_of(&rows);
    let meta = json!({"seq": store.seq()?, "shopId": store.shop_id(), "shopName": store.meta("shopName")?.unwrap_or(Value::Null),
        "epoch": store.epoch(), "schema": crate::store::SCHEMA_VERSION, "createdAt": now_iso(), "reason": reason});
    let devices = store.devices()?;
    let mut atts = store.att_all()?;
    // photographs first: the list must say which of them are really here
    let mut att_count = 0;
    let mut missing = Vec::new();
    for a in atts.iter_mut().filter(|a| a["state"] == "stored") {
        let file = format!("{}.{}", a["id"].as_str().unwrap_or(""), a["ext"].as_str().unwrap_or(""));
        let read = std::fs::read(store.att_dir().join(&file)).map_err(|e| e.to_string()).and_then(|bytes| {
            let sha = a["sha"].as_str().unwrap_or("");
            if sha.is_empty() || flat::sha256_hex(&bytes) == sha { Ok(bytes) } else { Err("the file is damaged".into()) }
        });
        match read {
            Ok(bytes) => {
                write_file(&dir.join("attachments").join(&file), &bytes)?;
                att_count += 1;
            }
            Err(why) => {
                // a state older versions skip when they check or restore a backup
                a["state"] = json!("unreadable");
                missing.push(json!({"id": a["id"], "file": file, "why": why}));
            }
        }
    }
    let mut files = Vec::new();
    for (name, bytes) in [
        ("leaves.jsonl", lines.into_bytes()),
        ("meta.json", serde_json::to_vec_pretty(&meta).unwrap()),
        ("devices.json", serde_json::to_vec_pretty(&devices).unwrap()),
        ("attachments.json", serde_json::to_vec_pretty(&atts).unwrap()),
    ] {
        write_file(&dir.join(name), &bytes)?;
        files.push(json!({"name": name, "sha256": flat::sha256_hex(&bytes), "bytes": bytes.len()}));
    }
    let counts: serde_json::Map<String, Value> = book
        .as_object()
        .map(|m| m.iter().map(|(k, v)| (k.clone(), json!(match v { Value::Object(o) => o.len(), Value::Array(a) => a.len(), _ => 1 }))).collect())
        .unwrap_or_default();
    let manifest = json!({"format": 1, "files": files, "bookSha256": flat::sha256_hex(flat::canonical(&book).as_bytes()),
        "leaves": rows.len(), "attachments": att_count, "missing": missing, "counts": counts, "meta": meta});
    write_file(&dir.join("manifest.json"), &serde_json::to_vec_pretty(&manifest).unwrap())?;
    let checked = verify(dir)?;
    let kept = backups_dir(store).join(&name);
    let mut tries = 0;
    while let Err(e) = std::fs::rename(dir, &kept) {
        // a virus scanner can hold a new file for a moment
        tries += 1;
        if tries > 20 {
            return Err(format!("the backup could not be given its name: {e}"));
        }
        std::thread::sleep(std::time::Duration::from_millis(100));
    }
    Ok(json!({"name": name, "path": kept.display().to_string(), "leaves": rows.len(), "attachments": att_count, "missing": missing.len(), "createdAt": meta["createdAt"], "verify": checked}))
}

/// Keep every pre-migration and pre-restore backup, the last 14 daily ones and
/// the last 20 made by hand. Only finished backups count, and only they are
/// ever removed: a folder without a manifest (a backup an older version could
/// not finish) is left alone and never pushes a good one out.
fn rotate(store: &HubStore) {
    let Ok(rd) = std::fs::read_dir(backups_dir(store)) else { return };
    let mut names: Vec<String> = rd.filter_map(|e| e.ok()).filter(|e| manifest(&e.path()).is_some()).map(|e| e.file_name().to_string_lossy().to_string()).collect();
    names.sort();
    for (kind, keep) in [("-daily-", 14usize), ("-manual-", 20)] {
        let list: Vec<&String> = names.iter().filter(|n| n.contains(kind)).collect();
        if list.len() > keep {
            for n in &list[..list.len() - keep] {
                let _ = std::fs::remove_dir_all(backups_dir(store).join(n));
            }
        }
    }
}

fn manifest(dir: &Path) -> Option<Value> {
    serde_json::from_slice(&std::fs::read(dir.join("manifest.json")).ok()?).ok()
}

pub fn list(store: &HubStore) -> Vec<Value> {
    let Ok(rd) = std::fs::read_dir(backups_dir(store)) else { return vec![] };
    let mut out: Vec<Value> = rd
        .filter_map(|e| e.ok())
        .filter_map(|e| {
            if e.file_name().to_string_lossy().starts_with(MAKING) {
                return None;
            }
            let m = manifest(&e.path())?;
            Some(json!({"name": e.file_name().to_string_lossy(), "createdAt": m["meta"]["createdAt"], "reason": m["meta"]["reason"], "leaves": m["leaves"], "attachments": m["attachments"], "missing": m["missing"].as_array().map(|a| a.len()).unwrap_or(0)}))
        })
        .collect();
    out.sort_by(|a, b| b["name"].as_str().cmp(&a["name"].as_str()));
    out
}

/// Prove a backup restores: every file matches its checksum, and the book
/// rebuilt from the backup's own fields matches the book it was taken from.
pub fn verify(dir: &Path) -> Result<Value, String> {
    let manifest: Value = serde_json::from_slice(&std::fs::read(dir.join("manifest.json")).map_err(|e| format!("no manifest: {e}"))?).map_err(|e| e.to_string())?;
    for f in manifest["files"].as_array().ok_or("bad manifest")? {
        let name = f["name"].as_str().unwrap_or("");
        let bytes = std::fs::read(dir.join(name)).map_err(|e| format!("{name} is missing: {e}"))?;
        if flat::sha256_hex(&bytes) != f["sha256"].as_str().unwrap_or("") {
            return Err(format!("{name} does not match its checksum"));
        }
    }
    let text = std::fs::read_to_string(dir.join("leaves.jsonl")).map_err(|e| e.to_string())?;
    let mut leaves = flat::Leaves::new();
    let mut n = 0;
    for line in text.lines().filter(|l| !l.is_empty()) {
        let row: Value = serde_json::from_str(line).map_err(|e| e.to_string())?;
        n += 1;
        if let Some(v) = row["rec"].get("v") {
            leaves.insert(row["p"].as_str().unwrap_or("").to_string(), v.clone());
        }
    }
    let book = flat::unflatten(leaves.iter());
    if flat::sha256_hex(flat::canonical(&book).as_bytes()) != manifest["bookSha256"].as_str().unwrap_or("") {
        return Err("the book rebuilt from this backup does not match the book it was taken from".into());
    }
    let atts: Vec<Value> = serde_json::from_slice(&std::fs::read(dir.join("attachments.json")).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    let mut photos = 0;
    for a in atts.iter().filter(|a| a["state"] == "stored") {
        let file = dir.join("attachments").join(format!("{}.{}", a["id"].as_str().unwrap_or(""), a["ext"].as_str().unwrap_or("")));
        let bytes = std::fs::read(&file).map_err(|_| format!("photo {} is missing from the backup", a["id"]))?;
        if flat::sha256_hex(&bytes) != a["sha"].as_str().unwrap_or("") {
            return Err(format!("photo {} in the backup is damaged", a["id"]));
        }
        photos += 1;
    }
    Ok(json!({"verified": true, "leaves": n, "photos": photos, "bookSha256": manifest["bookSha256"], "counts": manifest["counts"]}))
}

/// Build a new hub store from a verified backup, in `new_dir`.
pub fn restore_into(backup: &Path, new_dir: &Path) -> Result<Value, String> {
    let check = verify(backup)?;
    let store = HubStore::open(new_dir)?;
    if store.seq()? > 0 {
        return Err("the restore target is not empty".into());
    }
    let meta: Value = serde_json::from_slice(&std::fs::read(backup.join("meta.json")).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    let text = std::fs::read_to_string(backup.join("leaves.jsonl")).map_err(|e| e.to_string())?;
    let rows: Vec<Value> = text.lines().filter(|l| !l.is_empty()).map(|l| serde_json::from_str(l).unwrap_or(Value::Null)).collect();
    store.load_dump(&rows, meta["seq"].as_u64().unwrap_or(0))?;
    for d in serde_json::from_slice::<Vec<crate::store::Device>>(&std::fs::read(backup.join("devices.json")).map_err(|e| e.to_string())?).map_err(|e| e.to_string())? {
        store.put_device(&d)?;
    }
    for a in serde_json::from_slice::<Vec<Value>>(&std::fs::read(backup.join("attachments.json")).map_err(|e| e.to_string())?).map_err(|e| e.to_string())? {
        if a["state"] == "stored" {
            let name = format!("{}.{}", a["id"].as_str().unwrap_or(""), a["ext"].as_str().unwrap_or(""));
            std::fs::copy(backup.join("attachments").join(&name), store.att_dir().join(&name)).map_err(|e| e.to_string())?;
        }
        store.put_att_meta(a["id"].as_str().unwrap_or(""), &a)?;
    }
    store.set_meta("shopId", &meta["shopId"])?;
    store.set_meta("shopName", &meta["shopName"])?;
    // a new epoch tells every connected computer to take the restored shop whole
    store.set_meta("epoch", &json!(format!("{}-restored-{}", meta["shopId"].as_str().unwrap_or(""), util::rand_hex(4))))?;
    store.set_meta("initializedAt", &json!(now_iso()))?;
    store.set_meta("restoredFrom", &json!(backup.file_name().map(|n| n.to_string_lossy().to_string())))?;
    let rebuilt = flat::sha256_hex(flat::canonical(&store.book()?).as_bytes());
    if rebuilt != check["bookSha256"].as_str().unwrap_or("") {
        return Err("the restored hub does not match the backup".into());
    }
    Ok(json!({"restored": true, "leaves": check["leaves"], "photos": check["photos"], "bookSha256": rebuilt}))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::store::Op;
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::sync::Arc;

    fn shop(tag: &str) -> HubStore {
        HubStore::open(&std::env::temp_dir().join(format!("shophub-backup-{tag}-{}-{}", std::process::id(), util::rand_hex(4))).join("hub")).unwrap()
    }

    #[test]
    fn a_backup_taken_while_somebody_is_saving_still_verifies() {
        let s = Arc::new(shop("busy"));
        s.import_book(&json!({"settings": {"shopName": "x"}, "orders": {"o1": {"n": 0}}}), "host").unwrap();
        let (stop, w) = (Arc::new(AtomicBool::new(false)), s.clone());
        let stopped = stop.clone();
        let writer = std::thread::spawn(move || {
            let mut n = 0;
            while !stopped.load(Ordering::Relaxed) {
                n += 1;
                let p = flat::path_string(&["orders".to_string(), format!("o{n}"), "note".to_string()]);
                w.apply("laptop", &[Op { id: format!("w{n}"), p, b: 0, v: Some(json!(n)) }]).unwrap();
            }
            n
        });
        let made: Vec<Value> = (0..12).map(|_| create(&s, "manual").unwrap()).collect();
        stop.store(true, Ordering::Relaxed);
        assert!(writer.join().unwrap() > 1, "nothing was saved meanwhile, so this proved nothing");
        for b in made {
            verify(Path::new(b["path"].as_str().unwrap())).unwrap();
        }
    }

    #[test]
    fn a_photo_that_cannot_be_read_does_not_stop_the_backup() {
        let s = shop("photo");
        s.import_book(&json!({"settings": {"shopName": "x"}}), "host").unwrap();
        for (id, bytes) in [("att-1-1", &b"good"[..]), ("att-2-2", b"gone"), ("att-3-3", b"damaged")] {
            std::fs::write(s.att_dir().join(format!("{id}.jpg")), bytes).unwrap();
            s.put_att_meta(id, &json!({"id": id, "ext": "jpg", "sha": flat::sha256_hex(bytes), "state": "stored"})).unwrap();
        }
        std::fs::remove_file(s.att_dir().join("att-2-2.jpg")).unwrap();
        std::fs::write(s.att_dir().join("att-3-3.jpg"), b"dxmaged").unwrap();
        let b = create(&s, "daily").unwrap();
        assert_eq!((b["attachments"].as_u64(), b["missing"].as_u64()), (Some(1), Some(2)));
        assert_eq!(list(&s)[0]["missing"], 2);
        let to = s.dir().parent().unwrap().join(format!("photo-restored-{}", util::rand_hex(4)));
        restore_into(Path::new(b["path"].as_str().unwrap()), &to).unwrap();
        assert_eq!(std::fs::read(to.join("attachments").join("att-1-1.jpg")).unwrap(), b"good");
    }

    #[test]
    fn failed_backups_never_push_good_ones_out() {
        let top = std::env::temp_dir().join(format!("shophub-backup-rotate-{}-{}", std::process::id(), util::rand_hex(4)));
        let s = HubStore::open(&top.join("hub")).unwrap();
        s.import_book(&json!({"settings": {"shopName": "x"}}), "host").unwrap();
        let dir = backups_dir(&s);
        // what older versions left behind: unfinished folders, newer than every good backup
        for n in 0..30 {
            for kind in ["daily", "manual"] {
                std::fs::create_dir_all(dir.join(format!("29990101T0000{n:02}Z-{kind}-ab{n:02}")).join("attachments")).unwrap();
            }
        }
        let good: Vec<String> = (0..3).map(|_| create(&s, "manual").unwrap()["name"].as_str().unwrap().to_string()).collect();
        for _ in 0..17 {
            create(&s, "daily").unwrap();
        }
        let have: Vec<String> = list(&s).iter().map(|b| b["name"].as_str().unwrap().to_string()).collect();
        assert!(good.iter().all(|g| have.contains(g)), "{have:?}");
        assert_eq!(have.iter().filter(|n| n.contains("-daily-")).count(), 14, "finished daily backups still rotate");
        assert_eq!(std::fs::read_dir(&dir).unwrap().filter(|e| !e.as_ref().unwrap().path().join("manifest.json").exists()).count(), 60, "unfinished folders are left alone");
        // one that fails leaves nothing behind and removes nothing
        std::fs::create_dir_all(s.att_dir().join("sub")).unwrap();
        std::fs::write(s.att_dir().join("sub").join("x.jpg"), b"x").unwrap();
        s.put_att_meta("x", &json!({"id": "sub/x", "ext": "jpg", "sha": "", "state": "stored"})).unwrap();
        assert!(create(&s, "daily").is_err(), "a file that cannot be written fails the backup");
        assert_eq!(list(&s).len(), have.len());
        assert!(!std::fs::read_dir(&dir).unwrap().any(|e| e.unwrap().file_name().to_string_lossy().starts_with(MAKING)));
    }

    #[test]
    fn long_decimals_come_back_from_a_backup_exactly() {
        let s = shop("decimals");
        let list: Vec<f64> = vec![907.3038322028689, 481.83792520110524, 432.95284981322555, 112.5, 0.1 + 0.2];
        s.import_book(&json!({"settings": {"shopName": "x"}, "n": list}), "host").unwrap();
        let b = create(&s, "manual").unwrap();
        verify(Path::new(b["path"].as_str().unwrap())).unwrap();
        assert_eq!(s.book().unwrap()["n"], json!(list));
    }
}
