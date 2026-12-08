import { db, error, fail } from "@/lib/works";
import { getImage } from "@/lib/image-store";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const row = await db().prepare(
      "SELECT image_key,second_image_key FROM works WHERE id=?",
    ).bind(id).first<{ image_key: string; second_image_key: string | null }>();
    if (!row) throw error("圖片已取消公開或不存在。", 404);
    const key = new URL(request.url).searchParams.get("index") === "2"
      ? row.second_image_key
      : row.image_key;
    if (!key) throw error("圖片不存在。", 404);
    const image = await getImage(key);
    return new Response(image.bytes, {
      headers: {
        "Content-Type": image.contentType,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (cause) {
    return fail(cause);
  }
}

