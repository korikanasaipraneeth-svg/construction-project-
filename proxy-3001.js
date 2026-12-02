const http = require("http");
const net = require("net");

const TARGET_HOST = "127.0.0.1";
const TARGET_PORT = 3000;

const keepAliveAgent = new http.Agent({
  keepAlive: true,
  keepAliveMsecs: 15000,
  maxSockets: 64,
  maxFreeSockets: 16,
});

function createForwardServer() {
  const server = http.createServer((req, res) => {
    const options = {
      hostname: TARGET_HOST,
      port: TARGET_PORT,
      path: req.url,
      method: req.method,
      agent: keepAliveAgent,
      timeout: 30000,
      headers: { ...req.headers, host: `localhost:${TARGET_PORT}` },
    };

    const proxyReq = http.request(options, (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
      proxyRes.pipe(res, { end: true });
    });

    proxyReq.on("timeout", () => {
      proxyReq.destroy(new Error("Upstream timeout"));
    });

    proxyReq.on("error", (err) => {
      if (!res.headersSent) {
        res.writeHead(502, { "Content-Type": "text/plain" });
      }
      if (!res.writableEnded) {
        res.end("Port 3000 connecting: " + err.message);
      }
    });

    req.on("aborted", () => {
      proxyReq.destroy();
    });

    req.pipe(proxyReq, { end: true });
  });

  server.keepAliveTimeout = 60000;
  server.headersTimeout = 65000;

  server.on("upgrade", (req, socket, head) => {
    const targetSocket = net.connect(TARGET_PORT, TARGET_HOST, () => {
      const headers = Object.entries({ ...req.headers, host: `localhost:${TARGET_PORT}` })
        .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : v}`)
        .join("\r\n");
      targetSocket.write(`${req.method} ${req.url} HTTP/${req.httpVersion}\r\n${headers}\r\n\r\n`);
      if (head && head.length) targetSocket.write(head);
      socket.pipe(targetSocket);
      targetSocket.pipe(socket);
    });
    targetSocket.on("error", () => socket.destroy());
    socket.on("error", () => targetSocket.destroy());
  });

  return server;
}

const serverV4 = createForwardServer();
const serverV6 = createForwardServer();

serverV4.listen(3001, "127.0.0.1", () => {
  console.log("Proxy forwarder 127.0.0.1:3001 -> 127.0.0.1:3000 is active (keep-alive enabled)");
});

serverV6.listen(3001, "::1", () => {
  console.log("Proxy forwarder [::1]:3001 -> 127.0.0.1:3000 is active (keep-alive enabled)");
});
