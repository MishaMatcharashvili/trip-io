import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, test } from "node:test";
import { cachedReader } from "./site-fetch.ts";

describe("reading a site again", () => {
  test("a page read once is not asked for twice; a failure is", async () => {
    const dir = mkdtempSync(join(tmpdir(), "pages-"));
    const asked: string[] = [];
    let down = true;
    const read = cachedReader(async (url) => {
      asked.push(url);
      if (url.endsWith("/b") && down) throw new Error("500");
      return `page ${url}`;
    }, dir);
    try {
      assert.equal(await read("https://x.test/a"), "page https://x.test/a");
      assert.equal(await read("https://x.test/a"), "page https://x.test/a");
      await assert.rejects(read("https://x.test/b"));
      down = false;
      assert.equal(await read("https://x.test/b"), "page https://x.test/b");
      assert.equal(asked.length, 3);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
});
