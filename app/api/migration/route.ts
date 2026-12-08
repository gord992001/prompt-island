import { db, error, fail, json, user } from "@/lib/works";
import { deleteImages, putImage } from "@/lib/image-store";

const SOURCE = "https://prompt-island-1104.sahua992001.chatgpt.site";
const OWNER_HASH = "803e5d5d6b502327663277fe3d96e87e14b457cfdbdf08cb3759476bb2a86118";

type PublicWork = {
  id: string;
  author: string;
  title: string;
  prompt: string;
  model: string;
  category: string;
  created_at: number;
  hasSecondImage: boolean;
};

async function owner(request: Request) {
  const identity = await user(request, true);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(identity.userId));
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  if (hash !== OWNER_HASH) throw error("無權搬移公開作品。", 403);
  return identity.userId;
}

async function sourceImage(id: string, index: number) {
  const response = await fetch(`${SOURCE}/api/works/${id}/image?index=${index}`, { cache: "no-store" });
  const contentType = response.headers.get("content-type")?.split(";")[0] ?? "";
  if (!response.ok || !/^image\/(jpeg|png|webp|gif)$/.test(contentType)) {
    throw error("舊站公開圖片無法讀取。", 502);
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length < 16 || bytes.length > 3_200_000) {
    throw error("舊站公開圖片大小不符合限制。", 502);
  }
  return { bytes, contentType };
}

export async function POST(request: Request) {
  try {
    const userId = await owner(request);
    const response = await fetch(`${SOURCE}/api/works?offset=0`, { cache: "no-store" });
    if (!response.ok) throw error("舊站公開作品無法讀取。", 502);
    const data = await response.json() as { works?: PublicWork[]; hasMore?: boolean };
    if (!Array.isArray(data.works) || data.works.length !== 20 || data.hasMore) {
      throw error("舊站作品數量已變更，請先重新核對。", 409);
    }
    const database = db();
    const existing = await database.prepare("SELECT id FROM works").all<{ id: string }>();
    const ids = new Set(existing.results.map(row => row.id));
    const work = data.works.find(row => !ids.has(row.id));
    if (!work) return json({ imported: false, remaining: 0 });
    if (!/^[a-f0-9-]{36}$/.test(work.id) || !work.title || !work.prompt) {
      throw error("舊站作品資料格式錯誤。", 502);
    }
    const images = [await sourceImage(work.id, 1)];
    if (work.hasSecondImage) images.push(await sourceImage(work.id, 2));
    const keys = images.map(() => `public/${work.id}/${crypto.randomUUID()}`);
    try {
      for (const [index, image] of images.entries()) {
        await putImage(keys[index], image.bytes, image.contentType);
      }
      const saved = await database.prepare(
        "INSERT INTO works(id,owner,author,title,prompt,model,category,image_key,second_image_key,created_at) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING",
      ).bind(
        work.id, userId, work.author, work.title, work.prompt, work.model,
        work.category, keys[0], keys[1] ?? null, work.created_at,
      ).run();
      if (saved.meta.changes !== 1) throw error("作品已在搬移中，請重試。", 409);
    } catch (cause) {
      await deleteImages(keys).catch(() => console.error("Could not clean up failed import"));
      throw cause;
    }
    return json({
      imported: true,
      remaining: data.works.filter(row => !ids.has(row.id)).length - 1,
    });
  } catch (cause) {
    return fail(cause);
  }
}

