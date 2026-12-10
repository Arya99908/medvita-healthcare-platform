import { afterEach, describe, expect, it, vi } from "vitest";
import {
  neutralizeCsvCell,
  safeHttpsUrl,
  safeRelativeRedirect,
  sanitizeDownloadFilename,
} from "./sanitize";
import { assertSameOrigin, resetRateLimitsForTest } from "@/lib/billing/security";
import { GET as exportGet } from "@/app/api/account/export/route";
import { createClient } from "@/lib/supabase/server";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

describe("security sanitization and origin hardening", () => {
  afterEach(() => {
    resetRateLimitsForTest();
    vi.clearAllMocks();
  });

  it("blocks open-redirect vectors in relative redirect paths", () => {
    expect(safeRelativeRedirect("/account/billing?plan=family_plus")).toBe("/account/billing?plan=family_plus");
    expect(safeRelativeRedirect("//evil.example/phish", "/account")).toBe("/account");
    expect(safeRelativeRedirect("https://evil.example/phish", "/")).toBe("/");
    expect(safeRelativeRedirect("/\\evil.example", "/")).toBe("/");
    expect(safeRelativeRedirect("javascript:alert(1)", "/")).toBe("/");
    expect(safeRelativeRedirect("/account\r\nSet-Cookie: a=b", "/")).toBe("/");
  });

  it("permits only valid https external URLs and rejects script/data protocols", () => {
    expect(safeHttpsUrl("https://www.who.int/health")).toBe("https://www.who.int/health");
    expect(safeHttpsUrl("javascript:alert(document.cookie)")).toBeNull();
    expect(safeHttpsUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(safeHttpsUrl("http://example.com")).toBeNull();
    expect(safeHttpsUrl("not a url")).toBeNull();
  });

  it("sanitizes download filenames and CSV formula triggers", () => {
    const clean = sanitizeDownloadFilename("../../etc/passwd\n.txt");
    expect(clean).not.toContain("..");
    expect(clean).not.toContain("/");
    expect(clean).toBe("etc-passwd.txt");
    expect(sanitizeDownloadFilename('report"name?.pdf')).toBe("report-name-.pdf");
    expect(neutralizeCsvCell("=CMD('calc')")).toBe("'=CMD('calc')");
    expect(neutralizeCsvCell("+1234")).toBe("'+1234");
    expect(neutralizeCsvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(neutralizeCsvCell("Normal note")).toBe("Normal note");
  });

  it("enforces same-origin CORS/CSRF guards across Origin, Referer, and Sec-Fetch-Site", () => {
    expect(
      assertSameOrigin(
        new Request("https://medvita.health/api/billing/checkout", {
          headers: { "sec-fetch-site": "cross-site" },
        }),
      ),
    ).toBe(false);

    expect(
      assertSameOrigin(
        new Request("https://medvita.health/api/billing/checkout", {
          headers: { host: "medvita.health", origin: "https://evil.attacker" },
        }),
      ),
    ).toBe(false);

    expect(
      assertSameOrigin(
        new Request("https://medvita.health/api/billing/checkout", {
          headers: { host: "medvita.health", referer: "https://evil.attacker/form" },
        }),
      ),
    ).toBe(false);

    expect(
      assertSameOrigin(
        new Request("https://medvita.health/api/billing/checkout", {
          headers: {
            host: "medvita.health",
            origin: "https://medvita.health",
            "sec-fetch-site": "same-origin",
          },
        }),
      ),
    ).toBe(true);
  });

  it("blocks cross-origin export attempts and rate-limits repeated exports", async () => {
    const blocked = await exportGet(
      new Request("https://medvita.health/api/account/export", {
        headers: { "sec-fetch-site": "cross-site" },
      }),
    );
    expect(blocked.status).toBe(403);

    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "u-rate" } }, error: null }) },
      rpc: vi.fn().mockResolvedValue({ data: { ok: true }, error: null }),
    } as never);

    for (let i = 0; i < 6; i++) {
      const ok = await exportGet(new Request("https://medvita.health/api/account/export"));
      expect(ok.status).toBe(200);
    }

    const limited = await exportGet(new Request("https://medvita.health/api/account/export"));
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBeTruthy();
  });
});
