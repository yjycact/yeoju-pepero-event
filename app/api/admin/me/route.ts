import { handle, json } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/admin";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return handle(async () => {
    const admin = await requireAdmin(req);
    return json({ role: admin.role });
  });
}
