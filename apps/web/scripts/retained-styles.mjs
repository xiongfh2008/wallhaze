import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Explicit release snapshots, not a wildcard over the source tree. A hashed
// URL is immutable. Never serve the newest stylesheet under an earlier name.
const released = {
  "D_9MiR9I.css": "b3f02d3ec622be622bf5d552ea1b4aba0d2da28ca01aac0c9b72d2c1affdbfd4",
  "CXkoS2rd.css": "d5b71a3de160ad99189f7af3adf3f31ae9f219e1fa5c79b19ce9007567b99b8e",
  "BKGICF1M.css": "d68ab07ede010f4f2848ef8c0237e41a656e20ee0b376994f1410e0e0a991442",
  "COOSc1MY.css": "0384e6d0bc6ac6b364912b0f360619cc430c2430e0ff0f9ac053ec68f8cfbd0f",
};

/**
 * @param {string} source
 * @param {string} target
 */
export function retainStyles(source, target) {
  mkdirSync(target, { recursive: true });
  for (const [file, sha] of Object.entries(released)) {
    // Normalize Windows text checkouts to the original production LF bytes.
    const css = readFileSync(join(source, file), "utf8").replace(/\r\n/g, "\n");
    if (createHash("sha256").update(css).digest("hex") !== sha) {
      throw new Error(`Unexpected release stylesheet content: ${file}`);
    }
    const output = join(target, file);
    if (existsSync(output)) {
      if (readFileSync(output, "utf8") !== css) {
        throw new Error(`Refusing to overwrite a different stylesheet: ${file}`);
      }
      continue;
    }
    writeFileSync(output, css, { flag: "wx" });
  }
}

// Write after bundling so earlier CSS is fetchable by URL, never imported
// or linked by today's HTML. Next dev reserves public/_next for itself.
/** @returns {import("vite").Plugin} */
export function retainedStyles() {
  return {
    name: "wallhaze:retained-styles",
    apply: "build",
    writeBundle: {
      order: "post",
      sequential: true,
      handler(output) {
        if (this.environment.name !== "client") return;
        if (!output.dir) throw new Error("Missing client assets directory");
        retainStyles(
          join(this.environment.config.root, "scripts", "release-css"),
          join(output.dir, "_next", "static", "css")
        );
      },
    },
  };
}
