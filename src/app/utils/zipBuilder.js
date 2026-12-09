/**
 * Pure-JavaScript PKZIP archive builder (STORE / method 0, zero external dependencies).
 * Produces standard ZIP files with IEEE 802.3 CRC-32 checksums, UTF-8 general-purpose
 * bit flag (0x0800), DOS timestamps, local file headers, central directory records,
 * and end-of-central-directory record.
 * Strictly Babel-6 / ES5-compatible.
 */

var CRC32_TABLE = null;

function getCrc32Table() {
    if (CRC32_TABLE !== null) {
        return CRC32_TABLE;
    }
    var table = new Uint32Array(256);
    for (var i = 0; i < 256; i++) {
        var c = i;
        for (var k = 0; k < 8; k++) {
            c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
        }
        table[i] = c >>> 0;
    }
    CRC32_TABLE = table;
    return table;
}

/**
 * Compute standard IEEE 802.3 CRC-32 checksum (unsigned 32-bit integer).
 * @param {Uint8Array|Array<number>} uint8Array
 * @returns {number}
 */
export function crc32(uint8Array) {
    var table = getCrc32Table();
    var bytes = uint8Array || [];
    var crc = 0xffffffff;
    for (var i = 0; i < bytes.length; i++) {
        crc = table[(crc ^ (bytes[i] & 0xff)) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Encode a JavaScript string to UTF-8 bytes using TextEncoder when available,
 * with a clean manual UTF-8 surrogate-pair fallback.
 * @param {string} str
 * @returns {Uint8Array}
 */
export function utf8ToBytes(str) {
    var text = typeof str === "string" ? str : String(str === null || typeof str === "undefined" ? "" : str);
    if (typeof TextEncoder !== "undefined") {
        try {
            return new TextEncoder().encode(text);
        } catch (e) {
            // Fall through to manual encoder
        }
    }
    var out = [];
    for (var i = 0; i < text.length; i++) {
        var code = text.charCodeAt(i);
        if (code < 0x80) {
            out.push(code);
        } else if (code < 0x800) {
            out.push(0xc0 | (code >> 6));
            out.push(0x80 | (code & 0x3f));
        } else if (code >= 0xd800 && code <= 0xdbff) {
            if (i + 1 < text.length) {
                var low = text.charCodeAt(i + 1);
                if (low >= 0xdc00 && low <= 0xdfff) {
                    var cp = ((code - 0xd800) << 10) + (low - 0xdc00) + 0x10000;
                    out.push(0xf0 | (cp >> 18));
                    out.push(0x80 | ((cp >> 12) & 0x3f));
                    out.push(0x80 | ((cp >> 6) & 0x3f));
                    out.push(0x80 | (cp & 0x3f));
                    i += 1;
                    continue;
                }
            }
            // Lone high surrogate -> U+FFFD
            out.push(0xef, 0xbf, 0xbd);
        } else if (code >= 0xdc00 && code <= 0xdfff) {
            // Lone low surrogate -> U+FFFD
            out.push(0xef, 0xbf, 0xbd);
        } else {
            out.push(0xe0 | (code >> 12));
            out.push(0x80 | ((code >> 6) & 0x3f));
            out.push(0x80 | (code & 0x3f));
        }
    }
    return new Uint8Array(out);
}

/**
 * Decode a base64 string (optionally prefixed with `data:...;base64,`) into Uint8Array.
 * @param {string} b64
 * @returns {Uint8Array}
 */
export function base64ToBytes(b64) {
    if (typeof b64 !== "string" || !b64) {
        return new Uint8Array(0);
    }
    var raw = b64;
    if (raw.indexOf("data:") === 0) {
        var commaIdx = raw.indexOf(",");
        if (commaIdx !== -1) {
            raw = raw.substring(commaIdx + 1);
        }
    }
    var clean = raw.replace(/\s+/g, "");
    if (!clean) {
        return new Uint8Array(0);
    }
    var decodeFn =
        typeof atob === "function"
            ? atob
            : typeof window !== "undefined" && typeof window.atob === "function"
            ? window.atob
            : null;
    if (decodeFn) {
        var binary = decodeFn(clean);
        var len = binary.length;
        var bytes = new Uint8Array(len);
        for (var i = 0; i < len; i++) {
            bytes[i] = binary.charCodeAt(i) & 0xff;
        }
        return bytes;
    }
    if (typeof Buffer !== "undefined" && typeof Buffer.from === "function") {
        var buf = Buffer.from(clean, "base64");
        return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    }
    return new Uint8Array(0);
}

function sanitizeZipPath(rawName, fallbackIndex) {
    var input = typeof rawName === "string" ? rawName : "";
    var normalized = input.replace(/\\/g, "/").replace(/^\/+/, "");
    var parts = normalized.split("/");
    var cleanParts = [];
    for (var i = 0; i < parts.length; i++) {
        var seg = parts[i].trim();
        if (!seg || seg === "." || seg === "..") {
            continue;
        }
        // Strip ASCII control characters and filesystem-unsafe symbols
        seg = seg.replace(/[\x00-\x1f\x7f:*?"<>|]+/g, "_").replace(/^\.+$/, "_");
        if (seg) {
            cleanParts.push(seg);
        }
    }
    if (cleanParts.length === 0) {
        return "file_" + String(fallbackIndex + 1);
    }
    return cleanParts.join("/");
}

function deduplicateZipPath(path, seenMap) {
    var key = path.toLowerCase();
    if (!seenMap[key]) {
        seenMap[key] = true;
        return path;
    }
    var slashIdx = path.lastIndexOf("/");
    var dir = slashIdx !== -1 ? path.substring(0, slashIdx + 1) : "";
    var base = slashIdx !== -1 ? path.substring(slashIdx + 1) : path;
    var dotIdx = base.lastIndexOf(".");
    var stem = dotIdx > 0 ? base.substring(0, dotIdx) : base;
    var ext = dotIdx > 0 ? base.substring(dotIdx) : "";
    var suffix = 2;
    var candidate = dir + stem + "_" + suffix + ext;
    while (seenMap[candidate.toLowerCase()]) {
        suffix += 1;
        candidate = dir + stem + "_" + suffix + ext;
    }
    seenMap[candidate.toLowerCase()] = true;
    return candidate;
}

function toDosDateTime(mtime) {
    var d = mtime instanceof Date && isFinite(mtime.getTime()) ? mtime : new Date();
    var year = d.getFullYear();
    if (year < 1980) {
        year = 1980;
    } else if (year > 2107) {
        year = 2107;
    }
    var dosTime =
        ((d.getHours() & 0x1f) << 11) |
        ((d.getMinutes() & 0x3f) << 5) |
        (Math.floor(d.getSeconds() / 2) & 0x1f);
    var dosDate =
        (((year - 1980) & 0x7f) << 9) |
        (((d.getMonth() + 1) & 0x0f) << 5) |
        (d.getDate() & 0x1f);
    return { time: dosTime & 0xffff, date: dosDate & 0xffff };
}

function resolveEntryBytes(entry) {
    if (!entry || typeof entry !== "object") {
        return new Uint8Array(0);
    }
    if (entry.data instanceof Uint8Array) {
        return entry.data;
    }
    if (typeof ArrayBuffer !== "undefined" && entry.data instanceof ArrayBuffer) {
        return new Uint8Array(entry.data);
    }
    if (typeof entry.data === "string") {
        return utf8ToBytes(entry.data);
    }
    if (typeof entry.base64 === "string" && entry.base64) {
        return base64ToBytes(entry.base64);
    }
    return new Uint8Array(0);
}

function writeUint16LE(buf, offset, value) {
    buf[offset] = value & 0xff;
    buf[offset + 1] = (value >>> 8) & 0xff;
}

function writeUint32LE(buf, offset, value) {
    var v = value >>> 0;
    buf[offset] = v & 0xff;
    buf[offset + 1] = (v >>> 8) & 0xff;
    buf[offset + 2] = (v >>> 16) & 0xff;
    buf[offset + 3] = (v >>> 24) & 0xff;
}

/**
 * Build a valid PKZIP (STORE / method 0) Blob from an array of file entries.
 * Each entry supports: `{ name, data?: string|Uint8Array, base64?: string, mtime?: Date }`.
 * @param {Array<object>} entries
 * @returns {Blob}
 */
export function buildZipBlob(entries) {
    var list = Array.isArray(entries) ? entries : [];
    var seenNames = Object.create(null);
    var chunks = [];
    var centralParts = [];
    var offset = 0;
    var centralSize = 0;
    var count = 0;

    for (var i = 0; i < list.length; i++) {
        var entry = list[i];
        if (!entry || typeof entry !== "object") {
            continue;
        }
        var safePath = deduplicateZipPath(sanitizeZipPath(entry.name, i), seenNames);
        var nameBytes = utf8ToBytes(safePath);
        var dataBytes = resolveEntryBytes(entry);
        var checksum = crc32(dataBytes);
        var size = dataBytes.length >>> 0;
        var dt = toDosDateTime(entry.mtime);

        // Local file header (30 bytes)
        var localHeader = new Uint8Array(30);
        writeUint32LE(localHeader, 0, 0x04034b50); // Local file header signature
        writeUint16LE(localHeader, 4, 20); // Version needed to extract (2.0)
        writeUint16LE(localHeader, 6, 0x0800); // General purpose bit flag (UTF-8 filename)
        writeUint16LE(localHeader, 8, 0); // Compression method (0 = STORE)
        writeUint16LE(localHeader, 10, dt.time); // Last mod file time
        writeUint16LE(localHeader, 12, dt.date); // Last mod file date
        writeUint32LE(localHeader, 14, checksum); // CRC-32
        writeUint32LE(localHeader, 18, size); // Compressed size
        writeUint32LE(localHeader, 22, size); // Uncompressed size
        writeUint16LE(localHeader, 26, nameBytes.length); // File name length
        writeUint16LE(localHeader, 28, 0); // Extra field length

        chunks.push(localHeader);
        chunks.push(nameBytes);
        chunks.push(dataBytes);

        // Central directory file header (46 bytes)
        var centralHeader = new Uint8Array(46);
        writeUint32LE(centralHeader, 0, 0x02014b50); // Central directory signature
        writeUint16LE(centralHeader, 4, 0x0314); // Version made by (Unix, PKZIP 2.0)
        writeUint16LE(centralHeader, 6, 20); // Version needed to extract (2.0)
        writeUint16LE(centralHeader, 8, 0x0800); // General purpose bit flag (UTF-8 filename)
        writeUint16LE(centralHeader, 10, 0); // Compression method (0 = STORE)
        writeUint16LE(centralHeader, 12, dt.time); // Last mod file time
        writeUint16LE(centralHeader, 14, dt.date); // Last mod file date
        writeUint32LE(centralHeader, 16, checksum); // CRC-32
        writeUint32LE(centralHeader, 20, size); // Compressed size
        writeUint32LE(centralHeader, 24, size); // Uncompressed size
        writeUint16LE(centralHeader, 28, nameBytes.length); // File name length
        writeUint16LE(centralHeader, 30, 0); // Extra field length
        writeUint16LE(centralHeader, 32, 0); // File comment length
        writeUint16LE(centralHeader, 34, 0); // Disk number start
        writeUint16LE(centralHeader, 36, 0); // Internal file attributes
        writeUint32LE(centralHeader, 38, 0x81a40000); // External file attributes (-rw-r--r--)
        writeUint32LE(centralHeader, 42, offset); // Relative offset of local header

        centralParts.push(centralHeader);
        centralParts.push(nameBytes);

        centralSize += 46 + nameBytes.length;
        offset += 30 + nameBytes.length + size;
        count += 1;
    }

    for (var c = 0; c < centralParts.length; c++) {
        chunks.push(centralParts[c]);
    }

    // End of central directory record (22 bytes)
    var eocd = new Uint8Array(22);
    writeUint32LE(eocd, 0, 0x06054b50); // EOCD signature
    writeUint16LE(eocd, 4, 0); // Number of this disk
    writeUint16LE(eocd, 6, 0); // Disk where central directory starts
    writeUint16LE(eocd, 8, count & 0xffff); // Entries on this disk
    writeUint16LE(eocd, 10, count & 0xffff); // Total entries
    writeUint32LE(eocd, 12, centralSize); // Size of central directory
    writeUint32LE(eocd, 16, offset); // Offset of start of central directory
    writeUint16LE(eocd, 20, 0); // ZIP file comment length
    chunks.push(eocd);

    return new Blob(chunks, { type: "application/zip" });
}

var zipBuilder = {
    buildZipBlob: buildZipBlob,
    utf8ToBytes: utf8ToBytes,
    base64ToBytes: base64ToBytes,
    crc32: crc32,
};

export default zipBuilder;
