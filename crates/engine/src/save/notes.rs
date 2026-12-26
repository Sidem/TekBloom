//! The player's own notes on a world, carried by an exported `.ocworld` file after the world itself: the explored map
//! (`minimap/atlas.rs`), the prospected deposits (`minimap/marks.rs`) and the map pins (opaque bytes of the host's).
//!
//! The browser keeps them beside a world (`web/src/save/store.ts`), not in its autosaves or a co-op join: the map is up
//! to 16 MB, and no two players' are the same. A file is all a world has once it leaves the browser, so it takes them.
//!
//! Layout: `OCWN`, the format, then each part as its length and bytes. Invariant: notes are a courtesy, so a part that
//! can't be read is left out and the world loads all the same. To add a part: a field here, at the end.

use crate::bytes::{ByteReader, ByteWriter};
use crate::Game;

const MAGIC: &[u8] = b"OCWN";
const FORMAT: u8 = 1;

/// `save` (a world's bytes) as a file with these notes.
pub fn attach(save: &[u8], known: &[i32], map: &[u8], pins: &[u8]) -> Vec<u8> {
    let mut w = ByteWriter::default();
    w.bytes.reserve(save.len() + known.len() * 4 + map.len() + pins.len() + 32);
    w.bytes.extend_from_slice(save);
    w.bytes.extend_from_slice(MAGIC);
    w.u8(FORMAT);
    w.count(known.len());
    known.iter().for_each(|&v| w.i32(v));
    for part in [map, pins] {
        w.count(part.len());
        w.bytes.extend_from_slice(part);
    }
    w.bytes
}

/// Reads what follows a world in its file into `g`; false when it is anything but notes.
pub(super) fn read(r: &mut ByteReader, g: &mut Game) -> bool {
    if r.is_done() {
        return true;
    }
    if r.bytes(MAGIC.len()) != Some(MAGIC) {
        return false;
    }
    if r.u8() == Some(FORMAT) {
        read_parts(r, g);
    }
    true
}

fn read_parts(r: &mut ByteReader, g: &mut Game) -> Option<()> {
    let n = r.count()?;
    let known = r.bytes(n.checked_mul(4)?)?;
    let known: Vec<i32> = known.chunks_exact(4).map(|b| i32::from_le_bytes([b[0], b[1], b[2], b[3]])).collect();
    g.set_known_deposits(&known);
    let n = r.count()?;
    g.set_explored_map(r.bytes(n)?);
    let n = r.count()?;
    g.file_pins = r.bytes(n)?.to_vec();
    Some(())
}
