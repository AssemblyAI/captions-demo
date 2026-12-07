const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { after, before, test } = require("node:test");

const root = path.resolve(__dirname, "..");
let server;
let origin;

before(async () => {
  server = spawn(process.execPath, [
    require.resolve("serve/build/main.js"),
    "--listen", "tcp://127.0.0.1:0",
    "--no-clipboard",
  ], { cwd: root });

  await new Promise((resolve, reject) => {
    let output = "";
    const timeout = setTimeout(() => {
      reject(new Error(`Static server did not start: ${output}`));
    }, 5000);
    const receive = (chunk) => {
      output += chunk;
      const address = output.match(/http:\/\/(?:localhost|127\.0\.0\.1):\d+/);
      if (address) {
        clearTimeout(timeout);
        origin = address[0];
        resolve();
      }
    };
    server.stdout.on("data", receive);
    server.stderr.on("data", receive);
    server.once("error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });
    server.once("exit", (code) => {
      clearTimeout(timeout);
      reject(new Error(`Static server exited ${code}: ${output}`));
    });
  });
});

after(async () => {
  if (server && server.exitCode === null) {
    await new Promise((resolve) => {
      server.once("exit", resolve);
      server.kill("SIGTERM");
    });
  }
});

test("the player declares a default same-origin English caption track", async () => {
  const response = await fetch(origin);
  assert.equal(response.status, 200);
  const html = await response.text();
  const track = html.match(/<track\b[^>]*>/i)?.[0];
  assert.ok(track, "The player must declare a native caption track");
  assert.match(track, /kind="captions"/);
  assert.match(track, /srclang="en"/);
  assert.match(track, /\bdefault(?:\s|>)/);
  const source = track.match(/\bsrc="([^"]+)"/)?.[1];
  assert.ok(source);
  assert.equal(new URL(source, origin).origin, origin);
  assert.equal(new URL(source, origin).pathname, "/vtt/video.vtt");
});

test("the static server delivers the actual bundled WebVTT without a backend", async () => {
  const response = await fetch(`${origin}/vtt/video.vtt`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /^text\/vtt\b/);
  const vtt = await response.text();
  assert.equal(vtt, readFileSync(path.join(root, "vtt/video.vtt"), "utf8"));
  assert.match(vtt, /^WEBVTT/);
  assert.match(vtt, /00:04\.300 --> 00:08\.380/);
});

test("caption loading feedback has an accessible status region", async () => {
  const html = await (await fetch(origin)).text();
  const status = html.match(/<p\b[^>]*\bid="caption-status"[^>]*>/)?.[0];
  assert.ok(status, "Caption failures need visible feedback");
  assert.match(status, /\brole="status"/);
});
