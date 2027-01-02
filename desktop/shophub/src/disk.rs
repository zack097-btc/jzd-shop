//! The database file, able to recover from a failed write.
//!
//! After one failed read or write (a full disk, a failing drive) the database
//! refuses everything, for good, until its file is closed and opened again.
//! Here that happens by itself: the next use opens the file again, so work
//! goes on as soon as the disk does. What was committed before the failure is
//! safe; the failed change was not kept, and whoever asked for it is told.

use crate::util::now_ms;
use redb::backends::FileBackend;
use redb::{Database, ReadTransaction, StorageBackend, WriteTransaction};
use std::io;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

/// A problem is shown this long after the last failure, and until something has
/// been written since: a small write can fit on a disk where the next cannot.
const SETTLE_MS: u64 = 15_000;

#[derive(Debug, Default)]
struct Health {
    /// The file must be opened again before it is used.
    reopen: AtomicBool,
    /// The last failure: when, and what the system said.
    last: Mutex<Option<(u64, String)>>,
    /// Tests only: nothing more can be stored, as on a full disk. Opening the
    /// file still works, because that only writes over what is there.
    full: AtomicBool,
    opening: AtomicBool,
}

impl Health {
    fn note<T>(&self, r: io::Result<T>) -> io::Result<T> {
        if let Err(e) = &r {
            self.reopen.store(true, Ordering::SeqCst);
            *self.last.lock().unwrap() = Some((now_ms(), e.to_string()));
        }
        r
    }
    fn room(&self) -> io::Result<()> {
        if self.full.load(Ordering::SeqCst) && !self.opening.load(Ordering::SeqCst) {
            return Err(io::Error::new(io::ErrorKind::Other, "no space left on the disk"));
        }
        Ok(())
    }
}

#[derive(Debug)]
struct Watched {
    file: FileBackend,
    health: Arc<Health>,
}

impl StorageBackend for Watched {
    fn len(&self) -> io::Result<u64> {
        self.health.note(self.file.len())
    }
    fn read(&self, offset: u64, len: usize) -> io::Result<Vec<u8>> {
        self.health.note(self.file.read(offset, len))
    }
    fn set_len(&self, len: u64) -> io::Result<()> {
        self.health.note(self.health.room().and_then(|_| self.file.set_len(len)))
    }
    fn sync_data(&self, eventual: bool) -> io::Result<()> {
        self.health.note(self.file.sync_data(eventual))
    }
    fn write(&self, offset: u64, data: &[u8]) -> io::Result<()> {
        self.health.note(self.health.room().and_then(|_| self.file.write(offset, data)))
    }
}

pub struct Disk {
    path: PathBuf,
    db: Mutex<Option<Arc<Database>>>,
    health: Arc<Health>,
    /// A file that would not open is not tried again at once.
    tried: Mutex<Option<(Instant, String)>>,
}

fn e<E: std::fmt::Display>(x: E) -> String {
    x.to_string()
}

fn open_file(path: &Path, health: &Arc<Health>) -> Result<Database, String> {
    let file = std::fs::OpenOptions::new().read(true).write(true).create(true).truncate(false).open(path).map_err(e)?;
    let file = FileBackend::new(file).map_err(e)?;
    health.opening.store(true, Ordering::SeqCst);
    let db = Database::builder().create_with_backend(Watched { file, health: health.clone() }).map_err(e);
    health.opening.store(false, Ordering::SeqCst);
    db
}

impl Disk {
    pub fn open(path: PathBuf) -> Result<Disk, String> {
        let health = Arc::new(Health::default());
        let db = open_file(&path, &health)?;
        Ok(Disk { path, db: Mutex::new(Some(Arc::new(db))), health, tried: Mutex::new(None) })
    }

    fn db(&self) -> Result<Arc<Database>, String> {
        let mut slot = self.db.lock().unwrap();
        if let Some(db) = slot.as_ref() {
            if !self.health.reopen.load(Ordering::SeqCst) {
                return Ok(db.clone());
            }
        }
        let mut tried = self.tried.lock().unwrap();
        if let Some((at, why)) = tried.as_ref() {
            if at.elapsed() < Duration::from_secs(1) {
                return Err(why.clone());
            }
        }
        // closes the file, once whoever is still in the middle of using it is done
        *slot = None;
        let until = Instant::now() + Duration::from_secs(3);
        loop {
            self.health.reopen.store(false, Ordering::SeqCst);
            match open_file(&self.path, &self.health) {
                Ok(db) => {
                    *tried = None;
                    let db = Arc::new(db);
                    *slot = Some(db.clone());
                    return Ok(db);
                }
                Err(why) => {
                    let failing = self.health.reopen.swap(true, Ordering::SeqCst);
                    if failing || Instant::now() > until {
                        *tried = Some((Instant::now(), why.clone()));
                        return Err(why);
                    }
                    std::thread::sleep(Duration::from_millis(20));
                }
            }
        }
    }

    pub fn begin_read(&self) -> Result<ReadTransaction, String> {
        self.db()?.begin_read().map_err(e)
    }

    pub fn begin_write(&self) -> Result<WriteTransaction, String> {
        self.db()?.begin_write().map_err(e)
    }

    pub fn commit(&self, w: WriteTransaction) -> Result<(), String> {
        w.commit().map_err(e)?;
        let mut last = self.health.last.lock().unwrap();
        if last.as_ref().map(|(at, _)| now_ms().saturating_sub(*at) > SETTLE_MS).unwrap_or(false) {
            *last = None;
        }
        Ok(())
    }

    /// What the system said the last time this file could not be written or
    /// read, until it has worked again.
    pub fn trouble(&self) -> Option<String> {
        self.health.last.lock().unwrap().as_ref().map(|(_, why)| why.clone())
    }

    /// True when a problem is old enough that one good write would end it.
    pub fn due_a_check(&self) -> bool {
        self.health.last.lock().unwrap().as_ref().map(|(at, _)| now_ms().saturating_sub(*at) > SETTLE_MS).unwrap_or(false)
    }

    /// Tests and the development harness only: behave as a full disk does.
    pub fn debug_full(&self, on: bool) {
        self.health.full.store(on, Ordering::SeqCst);
    }
}
