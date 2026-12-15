import { describe, expect, it } from "vitest";
import { readJson } from "./request-json";

describe("readJson", () => {
  it("returns parsed JSON bodies", async () => {
    const request = new Request("https://mirfad.me/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentNumber: "S-001" })
    });

    await expect(readJson(request)).resolves.toEqual({ studentNumber: "S-001" });
  });

  it("returns null for malformed JSON bodies", async () => {
    const request = new Request("https://mirfad.me/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{"
    });

    await expect(readJson(request)).resolves.toBeNull();
  });
});
