import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "./route";

function request(path: string, search = "") {
  return new NextRequest(`http://localhost:3000${path}${search}`);
}

function params(...segments: string[]) {
  return { params: Promise.resolve({ path: segments }) };
}

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("API_URL", "http://backend.test");
  vi.stubEnv("NEXT_PUBLIC_API_URL", "");
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("GET /api/[...path] proxy route", () => {
  it("forwards the path and query string to the backend", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ items: [{ grant_id: 1 }] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const res = await GET(request("/api/grants/due", "?as_of=123"), params("grants", "due"));

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledWith(
      "http://backend.test/api/grants/due?as_of=123",
      expect.objectContaining({ cache: "no-store", signal: expect.anything() }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/json");
    expect(res.headers.get("cache-control")).toBe(
      "no-store, max-age=0, must-revalidate",
    );
    expect(await res.json()).toEqual({ items: [{ grant_id: 1 }] });
  });

  it("passes through non-2xx statuses, bodies and content types", async () => {
    fetchMock.mockResolvedValue(
      new Response("not found", {
        status: 404,
        headers: { "Content-Type": "text/plain" },
      }),
    );

    const res = await GET(request("/api/grants/999"), params("grants", "999"));

    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toBe("text/plain");
    expect(await res.text()).toBe("not found");
  });

  it("falls back to NEXT_PUBLIC_API_URL when API_URL is unset", async () => {
    vi.stubEnv("API_URL", "");
    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://public-backend.test");
    fetchMock.mockResolvedValue(new Response("[]", { status: 200 }));

    await GET(request("/api/stats"), params("stats"));

    expect(fetchMock).toHaveBeenCalledWith(
      "https://public-backend.test/api/stats",
      expect.anything(),
    );
  });

  it("returns 502 when the backend fetch times out", async () => {
    fetchMock.mockRejectedValue(
      new DOMException("The operation timed out.", "TimeoutError"),
    );

    const res = await GET(request("/api/stats"), params("stats"));

    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "backend unavailable" });
  });
});
