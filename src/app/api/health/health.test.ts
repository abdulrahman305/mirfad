import { expect, it, vi } from "vitest";
import { GET as live } from "./live/route";
import { GET as ready } from "./route";

const query = vi.hoisted(() => vi.fn());
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: query } }));

it("stays live during database outages and recovers readiness", async () => {
  query.mockRejectedValueOnce(new Error("private details")).mockResolvedValueOnce([]);
  const response = live();
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(query).not.toHaveBeenCalled();

  const outage = await ready();
  expect(outage.status).toBe(503);
  expect(outage.headers.get("cache-control")).toBe("no-store");
  expect(await outage.json()).toEqual({ status: "unavailable" });

  const recovery = await ready();
  expect(recovery.status).toBe(200);
  expect(recovery.headers.get("cache-control")).toBe("no-store");
  expect(await recovery.json()).toEqual({ status: "ok", database: "available" });
});
