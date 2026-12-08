import { db, error } from "./works";

const CHUNK_SIZE = 512_000;

export async function putImage(key: string, bytes: Uint8Array, contentType: string) {
  const database = db();
  for (let part = 0; part * CHUNK_SIZE < bytes.length; part++) {
    const chunk = bytes.slice(part * CHUNK_SIZE, (part + 1) * CHUNK_SIZE);
    await database.prepare(
      "INSERT INTO image_chunks(image_key,part,content_type,bytes) VALUES(?,?,?,?)",
    ).bind(key, part, contentType, chunk).run();
  }
}

export async function getImage(key: string) {
  const result = await db().prepare(
    "SELECT part,content_type,bytes FROM image_chunks WHERE image_key=? ORDER BY part",
  ).bind(key).all<{ part: number; content_type: string; bytes: number[] }>();
  const chunks = result.results;
  if (!chunks.length || chunks.some((chunk, index) => chunk.part !== index)) {
    throw error("圖片不存在或內容不完整。", 404);
  }
  const size = chunks.reduce((total, chunk) => total + chunk.bytes.length, 0);
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk.bytes, offset);
    offset += chunk.bytes.length;
  }
  return { bytes, contentType: chunks[0].content_type };
}

export async function deleteImages(keys: string[]) {
  const database = db();
  for (const key of keys) {
    await database.prepare("DELETE FROM image_chunks WHERE image_key=?").bind(key).run();
  }
}

