import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";

export const dynamic = "force-dynamic";

const CANDIDATES = ["download/openanalytics.zip", "public/openanalytics.zip"];

/**
 * Serves the source archive with a forced-download header so it works even
 * inside sandboxed preview iframes. When the archive isn't deployed alongside
 * the app (e.g. a plain clone), returns 404 and the UI hides the link.
 */
export async function GET(_req: NextRequest) {
  for (const rel of CANDIDATES) {
    try {
      const buf = await readFile(path.join(process.cwd(), rel));
      return new NextResponse(new Uint8Array(buf), {
        headers: {
          "Content-Type": "application/zip",
          "Content-Length": String(buf.length),
          "Content-Disposition": 'attachment; filename="openanalytics.zip"',
          "Cache-Control": "no-store",
        },
      });
    } catch {
      // try next candidate
    }
  }
  return NextResponse.json({ error: "Source archive not available" }, { status: 404 });
}

export async function HEAD(_req: NextRequest) {
  for (const rel of CANDIDATES) {
    try {
      const buf = await readFile(path.join(process.cwd(), rel));
      return new NextResponse(null, {
        headers: {
          "Content-Type": "application/zip",
          "Content-Length": String(buf.length),
          "Cache-Control": "no-store",
        },
      });
    } catch {
      // try next candidate
    }
  }
  return new NextResponse(null, { status: 404 });
}
