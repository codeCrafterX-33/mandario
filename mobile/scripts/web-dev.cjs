// Device development only. Use the same Next process as the browser, even if
// Next is listening only on localhost. Stream ranges without buffering files.
const http = require("node:http");

function webDev(webOrigin, next) {
  const origin = new URL(webOrigin);
  if (
    origin.protocol !== "http:" ||
    !["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname)
  ) {
    throw new Error(
      "The local development bridge requires a loopback web server.",
    );
  }
  return (req, res, done) => {
    if (!req.url.startsWith("/__mandario/")) return next(req, res, done);
    const path = req.url.slice("/__mandario".length);
    if (
      !path.startsWith("/") ||
      path.startsWith("//") ||
      path.includes("\\") ||
      path.includes("#")
    ) {
      res.writeHead(404).end();
      return;
    }
    const local = new URL(path, origin);
    const api =
      /^\/api\/(mobile|learn|exam-media|study-notes|vocabulary)(\/|$)/.test(
        local.pathname,
      );
    const media = /^\/(audio|images|videos|character-lab)\//.test(
      local.pathname,
    );
    if (
      local.origin !== origin.origin ||
      local.pathname !== path.split("?")[0] ||
      !(api || (media && ["GET", "HEAD"].includes(req.method)))
    ) {
      res.writeHead(404).end();
      return;
    }
    const headers = {};
    for (const name of [
      "accept",
      "content-type",
      "content-length",
      "range",
      "if-range",
      "if-none-match",
      "if-modified-since",
      ...(api ? ["authorization"] : []),
    ]) {
      if (req.headers[name]) headers[name] = req.headers[name];
    }
    const upstream = http.request(
      local,
      { method: req.method, headers },
      (response) => {
        const {
          connection,
          "transfer-encoding": encoding,
          "set-cookie": cookies,
          ...out
        } = response.headers;
        res.writeHead(response.statusCode, out);
        response.on("error", () => res.destroy());
        response.pipe(res);
      },
    );
    upstream.setTimeout(90000, () => upstream.destroy());
    upstream.on("error", () => {
      if (!res.headersSent) res.writeHead(502).end();
      else res.destroy();
    });
    res.on("close", () => upstream.destroy());
    req.pipe(upstream);
  };
}
module.exports = { webDev };
