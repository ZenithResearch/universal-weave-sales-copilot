import type { Plugin, ViteDevServer } from "vite";
import { resolve } from "node:path";
import { ResearchStore } from "./research-store.ts";

export function researchPlugin(): Plugin {
  let store: ResearchStore;
  const attach = (
    server: Pick<ViteDevServer, "config" | "httpServer" | "middlewares">,
  ) => {
    const root = resolve(server.config.root, "../..");
    store = new ResearchStore(
      resolve(root, "data/private/sales-research.sqlite"),
      resolve(root, "data/private/victoria-bc-workspace.json"),
    );
    server.httpServer?.once("close", () => store.close());
    server.middlewares.use("/api/research", async (req, res) => {
      const host = req.headers.host?.split(":")[0];
      if (!["127.0.0.1", "localhost"].includes(host ?? "")) {
        res.statusCode = 403;
        res.end("Local workspace only");
        return;
      }
      const path = req.url?.split("?")[0] ?? "/";
      res.setHeader("Content-Type", "application/json");
      res.setHeader("Cache-Control", "no-store");
      try {
        if (req.method === "GET" && (path === "/" || path === "/export")) {
          const data = store.read();
          res.statusCode = data ? 200 : 404;
          if (path === "/export")
            res.setHeader(
              "Content-Disposition",
              'attachment; filename="victoria-bc-workspace.json"',
            );
          res.end(
            JSON.stringify(data ?? { error: "No campaign imported yet" }),
          );
          return;
        }
        const origin = req.headers.origin;
        if (origin && origin !== `http://${req.headers.host}`) {
          res.statusCode = 403;
          res.end(JSON.stringify({ error: "Cross-origin update rejected" }));
          return;
        }
        if (req.headers["sec-fetch-site"] === "cross-site") {
          res.statusCode = 403;
          res.end(JSON.stringify({ error: "Cross-site update rejected" }));
          return;
        }
        if (!req.headers["content-type"]?.startsWith("application/json")) {
          res.statusCode = 415;
          res.end(JSON.stringify({ error: "Use application/json" }));
          return;
        }
        let body = "";
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 8_000_000) throw new Error("Import exceeds 8 MB");
        }
        const input = JSON.parse(body);
        if (req.method === "POST" && path === "/import")
          store.importDocument(input);
        else if (req.method === "PATCH" && path.startsWith("/accounts/"))
          store.updateAccount(
            decodeURIComponent(path.slice("/accounts/".length)),
            input,
          );
        else if (req.method === "PATCH" && path === "/planning")
          store.updatePlanning(input);
        else {
          res.statusCode = 404;
          res.end(JSON.stringify({ error: "Unknown research endpoint" }));
          return;
        }
        res.end(JSON.stringify(store.read()));
      } catch (error) {
        res.statusCode = 400;
        res.end(
          JSON.stringify({
            error:
              error instanceof Error
                ? error.message
                : "Research operation failed",
          }),
        );
      }
    });
  };
  return {
    name: "local-sales-research",
    configureServer: attach,
    configurePreviewServer: attach,
  };
}
