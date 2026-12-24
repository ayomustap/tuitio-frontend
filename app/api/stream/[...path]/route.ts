// Streaming proxy to the tuitio-backend Server-Sent Events endpoints. Unlike
// the buffered REST proxy (app/api/[...path]), this pipes the backend response
// body straight through so events arrive as they are produced, which the
// activity feed subscribes to and auto-reconnects (#61). Kept origin-relative
// for the same reason as the REST proxy: the backend can move without a rebuild.

import { NextRequest, NextResponse } from "next/server";
import { CACHE_CONTROL } from "@/lib/cacheStrategy";

export const dynamic = "force-dynamic";

const backendBase = () =>
  process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8080";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params;
  const target = `${backendBase()}/api/${path.join("/")}${req.nextUrl.search}`;
  try {
    const res = await fetch(target, {
      headers: { Accept: "text/event-stream" },
      cache: "no-store",
      // Tie the upstream request to the client connection: when the browser
      // navigates away or the EventSource is closed, abort the backend fetch
      // instead of leaking an open stream.
      signal: req.signal,
    });
    if (!res.ok || !res.body) {
      return NextResponse.json({ error: "stream unavailable" }, { status: 502 });
    }
    return new Response(res.body, {
      status: 200,
      headers: {
        "Content-Type": res.headers.get("Content-Type") ?? "text/event-stream",
        "Cache-Control": CACHE_CONTROL.stream,
        Connection: "keep-alive",
      },
    });
  } catch {
    return NextResponse.json({ error: "stream unavailable" }, { status: 502 });
  }
}
