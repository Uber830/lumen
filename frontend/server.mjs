// The server of the site.
//
// TanStack Start renders the pages on the server, and the session lives in a
// server function: the token is read from the cookie of the request and the
// backend is asked who the caller is. So the site needs a server, not only
// the static files.
//
// This server does three things:
//   - it serves the client bundle (the files the browser downloads),
//   - it renders the routes on the server,
//   - and it forwards the calls to the API (/v1) to the backend.
//
// The last one is what makes the site and the API share an origin: the
// browser only talks to this host, so the session cookie is a first-party
// cookie and travels with every call.
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL(".", import.meta.url));
const CLIENT_DIR = join(ROOT, "dist", "client");
const API_URL = (process.env.API_URL ?? "").replace(/\/$/, "");
const PORT = Number(process.env.PORT ?? 8080);

const { default: ssr } = await import(join(ROOT, "dist", "server", "server.js"));

const CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".xml": "application/xml",
};

/** The file of the client bundle that answers a path, or null when there is none. */
function resolveFile(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const full = join(CLIENT_DIR, normalize(decoded));
  // The path cannot escape the client folder.
  if (!full.startsWith(CLIENT_DIR + sep)) return null;
  if (!existsSync(full) || !statSync(full).isFile()) return null;
  return full;
}

async function readBody(req) {
  if (req.method === "GET" || req.method === "HEAD") return undefined;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return chunks.length ? Buffer.concat(chunks) : undefined;
}

/** Forward a call to the backend and relay its answer, cookies included. */
async function forwardToApi(req, res) {
  const target = new URL(req.url, API_URL);
  const headers = { ...req.headers };
  delete headers.host;
  delete headers["content-length"];
  const body = await readBody(req);

  // The browser can leave at any moment (the stream of events ends when the
  // person closes the tab): the call to the backend ends with it.
  const controller = new AbortController();
  res.on("close", () => controller.abort());

  const response = await fetch(target, {
    method: req.method,
    headers,
    body,
    redirect: "manual",
    signal: controller.signal,
  });

  const out = {};
  response.headers.forEach((value, key) => {
    // The body travels without compression: Node already decompresses it, so
    // the length is not the one of the answer either.
    if (key === "set-cookie" || key === "content-encoding" || key === "content-length") return;
    if (key === "transfer-encoding" || key === "connection") return;
    out[key] = value;
  });
  const cookies = response.headers.getSetCookie?.() ?? [];
  if (cookies.length > 0) out["set-cookie"] = cookies;
  res.writeHead(response.status, out);

  if (!response.body) {
    res.end();
    return;
  }

  // The answer goes as it comes: a stream of events never ends, and waiting
  // for it to finish would leave the browser with nothing.
  try {
    for await (const chunk of response.body) {
      if (!res.write(chunk)) {
        // The browser is slow: wait until it can take more.
        await new Promise((resolve) => res.once("drain", resolve));
      }
    }
    res.end();
  } catch {
    // The browser left in the middle of the answer: there is nobody left to
    // tell.
    res.end();
  }
}

/** Render a route on the server. */
async function render(req, res) {
  const origin = `http://${req.headers.host ?? "localhost"}`;
  const url = new URL(req.url, origin);
  const body = await readBody(req);
  const request = new Request(url, {
    method: req.method,
    headers: req.headers,
    ...(body ? { body, duplex: "half" } : {}),
  });
  const response = await ssr.fetch(request, {}, {});
  const out = {};
  response.headers.forEach((value, key) => {
    out[key] = value;
  });
  res.writeHead(response.status, out);
  res.end(Buffer.from(await response.arrayBuffer()));
}

const server = createServer((req, res) => {
  const pathname = new URL(req.url ?? "/", "http://localhost").pathname;
  // The API of the backend and its health probes.
  if (pathname.startsWith("/v1/") || pathname === "/health" || pathname === "/ready") {
    forwardToApi(req, res).catch((error) => {
      console.error("the backend did not answer", error);
      // The answer may have started already (a stream of events): then there
      // is nothing left to answer with a 502.
      if (res.headersSent) {
        res.end();
        return;
      }
      res.writeHead(502, { "content-type": "text/plain; charset=utf-8" });
      res.end("the backend did not answer");
    });
    return;
  }
  const file = resolveFile(pathname);
  if (file) {
    res.writeHead(200, {
      "content-type": CONTENT_TYPES[extname(file).toLowerCase()] ?? "application/octet-stream",
      "cache-control": pathname.startsWith("/assets/")
        ? "public, max-age=31536000, immutable"
        : "no-cache",
    });
    createReadStream(file).pipe(res);
    return;
  }
  render(req, res).catch((error) => {
    console.error("the page could not be rendered", error);
    res.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
    res.end("the page could not be rendered");
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Lumen is listening on ${PORT} (the backend is ${API_URL || "not configured"})`);
});
