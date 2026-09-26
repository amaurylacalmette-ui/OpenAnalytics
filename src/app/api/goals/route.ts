import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

async function ownedSite(userId: string, siteId: string) {
  return db.site.findFirst({ where: { id: siteId, userId } });
}

export async function GET(req: NextRequest) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const siteId = req.nextUrl.searchParams.get("siteId");
  if (!siteId) return NextResponse.json({ error: "siteId required" }, { status: 400 });
  const site = await ownedSite(user.id, siteId);
  if (!site) return NextResponse.json({ error: "site not found" }, { status: 404 });
  const goals = await db.goal.findMany({ where: { siteId: site.id } });
  return NextResponse.json({ goals });
}

export async function POST(req: NextRequest) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const siteId = String(body.siteId ?? "");
  const name = String(body.name ?? "").trim();
  const type = body.type === "page" ? "page" : "event";
  const target = String(body.target ?? "").trim();
  if (!siteId || !name || !target) {
    return NextResponse.json({ error: "name, type and target are required" }, { status: 400 });
  }
  const site = await ownedSite(user.id, siteId);
  if (!site) return NextResponse.json({ error: "site not found" }, { status: 404 });
  const goal = await db.goal.create({ data: { siteId: site.id, name, type, target } });
  return NextResponse.json({ goal });
}

export async function DELETE(req: NextRequest) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  const goal = await db.goal.findFirst({ where: { id, site: { userId: user.id } } });
  if (!goal) return NextResponse.json({ error: "goal not found" }, { status: 404 });
  await db.goal.delete({ where: { id: goal.id } });
  return NextResponse.json({ ok: true });
}
