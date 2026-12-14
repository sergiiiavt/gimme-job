// Minimal ZIP reader/writer for Playwright trace archives (stored or deflated, no ZIP64).
// Traces capture absolute file paths in call stacks; publishing them would expose the
// recording machine's user name and folder layout, so the recorder rewrites them.
import { crc32, deflateRawSync, inflateRawSync } from "node:zlib";

const TEXT_ENTRY = /^trace\.(trace|network|stacks)$/;
// An absolute path (Windows drive, UNC-free) that leads into this lab, as it appears in JSON text.
const LAB_PATH = /(?:[A-Za-z]:|\/)[^"\s()]*?examples(?:\\\\|\/)playwright-lab((?:(?:\\\\|\/)[^"\s():\\/]+)*)/g;
// Anything that still looks like a machine-local absolute path after sanitizing.
export const LOCAL_PATH = /[A-Za-z]:\\\\|[A-Za-z]:\/(?!\/)|\/(?:home|Users|root|tmp)\/|\\\\Users\\\\/;

export function readZip(buffer) {
  const eocd = buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) throw new Error("Not a ZIP archive");
  const count = buffer.readUInt16LE(eocd + 10);
  let offset = buffer.readUInt32LE(eocd + 16);
  const entries = [];
  for (let index = 0; index < count; index += 1) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) throw new Error("Corrupt central directory");
    const method = buffer.readUInt16LE(offset + 10);
    const time = buffer.readUInt16LE(offset + 12);
    const date = buffer.readUInt16LE(offset + 14);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.toString("utf8", offset + 46, offset + 46 + nameLength);
    const dataStart = localOffset + 30 + buffer.readUInt16LE(localOffset + 26) + buffer.readUInt16LE(localOffset + 28);
    const raw = buffer.subarray(dataStart, dataStart + compressedSize);
    if (method !== 0 && method !== 8) throw new Error(`Unsupported compression method ${method} in ${name}`);
    entries.push({ name, time, date, data: method === 8 ? inflateRawSync(raw) : Buffer.from(raw) });
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

export function writeZip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { name, time, date, data } of entries) {
    const nameBuffer = Buffer.from(name, "utf8");
    const compressed = deflateRawSync(data);
    const checksum = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(date, 12);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuffer.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(time, 12);
    central.writeUInt16LE(date, 14);
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuffer.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, nameBuffer, compressed);
    centrals.push(central, nameBuffer);
    offset += local.length + nameBuffer.length + compressed.length;
  }
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

export function traceTextEntries(entries) {
  return entries.filter((entry) => TEXT_ENTRY.test(entry.name)).map((entry) => ({ name: entry.name, text: entry.data.toString("utf8") }));
}

export function sanitizeTrace(buffer) {
  const entries = readZip(buffer).map((entry) => {
    if (!TEXT_ENTRY.test(entry.name)) return entry;
    const text = entry.data.toString("utf8").replace(LAB_PATH, (_, rest) => `examples/playwright-lab${rest.replaceAll("\\\\", "/")}`);
    return { ...entry, data: Buffer.from(text, "utf8") };
  });
  return writeZip(entries);
}
