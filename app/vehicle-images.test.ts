// Exercise static WebP decoding in a real browser when Chrome is available.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, it } from "vitest";

const chrome = ["/usr/bin/google-chrome", "/usr/bin/chromium-browser"].find(p => existsSync(p));

it.skipIf(!chrome)("decodes the vehicle catalog in Chrome", () => {
  const dir = mkdtempSync(join(tmpdir(), "liveopweg-fronts-"));
  try {
    const images = ["public/buses/fronts", "public/trains/fronts"].flatMap(folder =>
      readdirSync(folder).filter(file => file.endsWith(".webp")).map(file =>
        pathToFileURL(join(folder, file)).href));
    expect(images.length).toBeGreaterThanOrEqual(263);
    const file = join(dir, "check.html");
    writeFileSync(file, '<!doctype html><title>loading</title>' +
      images.map(url => '<img width="32" height="32" src="' + url + '">').join("") +
      '<script>onload=()=>{document.title=Array.from(document.images).every(i=>i.naturalWidth>0 && i.naturalHeight>0)?"ready":"broken"}</script>');
    const dom = execFileSync(chrome!, ["--headless", "--disable-gpu", "--no-first-run",
      "--user-data-dir=" + join(dir, "profile"), "--dump-dom", pathToFileURL(file).href],
    { encoding: "utf8", timeout: 30000 });
    expect(dom).toContain("<title>ready</title>");
  } finally {
    rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  }
}, 40000);
