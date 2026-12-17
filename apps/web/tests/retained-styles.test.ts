import { afterEach, describe, expect, it } from "vitest";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { retainStyles } from "../scripts/retained-styles.mjs";

const snapshots = join(process.cwd(), "scripts", "release-css");
const temporary: string[] = [];
function tempDir() {
  const dir = mkdtempSync(join(tmpdir(), "wallhaze-css-"));
  temporary.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of temporary.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("historical stylesheet URLs", () => {
  it("retains the known versions, is idempotent and leaves new files alone", () => {
    const dir = tempDir();
    writeFileSync(join(dir, "other.css"), "html{}");
    retainStyles(snapshots, dir);
    retainStyles(snapshots, dir);
    expect(readdirSync(dir)).toEqual(expect.arrayContaining(["CXkoS2rd.css", "BKGICF1M.css", "COOSc1MY.css", "D_9MiR9I.css"]));
    expect(readFileSync(join(dir, "other.css"), "utf8")).toBe("html{}");
  });

  it("refuses to replace an existing stylesheet at a conflicting URL", () => {
    const dir = tempDir();
    const existing = join(dir, "CXkoS2rd.css");
    writeFileSync(existing, "html{}");
    expect(() => retainStyles(snapshots, dir)).toThrow(/overwrite/);
    expect(readFileSync(existing, "utf8")).toBe("html{}");
  });

  it("blocks modified snapshots before serving them", () => {
    const source = tempDir();
    cpSync(snapshots, source, { recursive: true });
    writeFileSync(join(source, "CXkoS2rd.css"), "html{}");
    expect(() => retainStyles(source, tempDir())).toThrow(/Unexpected release/);
  });
});
