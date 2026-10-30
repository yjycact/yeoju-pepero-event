import { json } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/** v1에서 쓰던 주소입니다. v2부터는 /api/missions/proof 로 사진을 직접 보냅니다. */
export async function POST() {
  return json({ error: "페이지를 새로고침한 뒤 다시 시도해 주세요.", code: "gone" }, 410);
}
