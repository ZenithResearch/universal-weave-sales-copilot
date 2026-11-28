import type { Plugin, ViteDevServer } from "vite";
import { resolve } from "node:path";
import { SalesStore, RevisionConflict } from "./sales-store.ts";
import { ResearchStore } from "./research-store.ts";
import { migrateLegacy } from "./legacy-sales-adapter.ts";
import type { Collection } from "../src/sales/model.ts";
import { ontologyProjection } from "./sales-ontology.ts";
export function salesPlugin(): Plugin {
  const attach = (
    server: Pick<ViteDevServer, "config" | "httpServer" | "middlewares">,
  ) => {
    const file = resolve(
      server.config.root,
      "../../data/private/sales-research.sqlite",
    );
    const legacy = new ResearchStore(file),
      store = new SalesStore(file);
    try {
      const old = legacy.read();
      if (old && !store.migrated("research-0.1-to-sales-0.2"))
        store.import(migrateLegacy(old), "research-0.1-to-sales-0.2");
    } catch (error) {
      store.close();
      legacy.close();
      throw error;
    }
    server.httpServer?.once("close", () => {
      store.close();
      legacy.close();
    });
    server.middlewares.use("/api/sales", async (req, res) => {
      const path = (req.url?.split("?")[0] ?? "/").split("/").filter(Boolean),
        host = req.headers.host;
      res.setHeader("Content-Type", "application/json");
      res.setHeader("Cache-Control", "no-store");
      const fail = (status: number, error: string) => {
        res.statusCode = status;
        res.end(JSON.stringify({ error }));
      };
      if (!["127.0.0.1", "localhost"].includes(host?.split(":")[0] ?? "")) {
        fail(403, "Local workspace only");
        return;
      }
      try {
        if (req.method === "GET") {
          if (path.length === 0) {
            res.end(JSON.stringify({ workspaces: store.list() }));
            return;
          }
          if (
            path[0] === "workspaces" &&
            (path.length === 2 ||
              (path.length === 3 && ["export", "ontology"].includes(path[2]!)))
          ) {
            const data = store.read(path[1]!);
            if (!data) {
              fail(404, "Unknown business workspace");
              return;
            }
            if (path[2] === "export")
              res.setHeader(
                "Content-Disposition",
                `attachment; filename="sales-${data.business.id}.json"`,
              );
            res.end(
              JSON.stringify(
                path[2] === "ontology" ? ontologyProjection(data) : data,
              ),
            );
            return;
          }
          fail(404, "Unknown sales endpoint");
          return;
        }
        if (
          (req.headers.origin && req.headers.origin !== `http://${host}`) ||
          req.headers["sec-fetch-site"] === "cross-site"
        ) {
          fail(403, "Cross-origin updates are rejected");
          return;
        }
        if (!req.headers["content-type"]?.startsWith("application/json")) {
          fail(415, "Use application/json");
          return;
        }
        let body = "";
        for await (const chunk of req) {
          body += chunk;
          if (Buffer.byteLength(body) > 32_000_000)
            throw new Error("Workspace import exceeds 32 MB");
        }
        const input = JSON.parse(body);
        if (
          req.method === "POST" &&
          path.length === 1 &&
          path[0] === "workspaces"
        ) {
          res.end(JSON.stringify(store.create(input.name, input.currency)));
          return;
        }
        if (
          req.method === "POST" &&
          path.length === 1 &&
          path[0] === "import"
        ) {
          res.end(
            JSON.stringify(
              store.import(
                input.schema_version === "0.1.0" ? migrateLegacy(input) : input,
              ),
            ),
          );
          return;
        }
        if (path[0] !== "workspaces" || !path[1] || path.length < 3) {
          fail(404, "Unknown sales endpoint");
          return;
        }
        const id = path[1],
          action = path[2];
        let data;
        if (
          path.length === 4 &&
          action === "records" &&
          (req.method === "POST" || req.method === "PUT")
        )
          data = store.saveEntity(
            id,
            path[3] as Collection,
            input.record,
            input.revision,
            req.method === "POST",
            input.identity,
          );
        else if (
          path.length === 3 &&
          action === "batch" &&
          req.method === "POST"
        )
          data = store.batch(
            id,
            input.records,
            input.revision,
            input.importKey,
            input.note,
          );
        else if (
          path.length === 4 &&
          action === "directory" &&
          path[3] === "people" &&
          req.method === "PUT"
        )
          data = store.person(id, input.person, input.revision);
        else if (
          path.length === 3 &&
          req.method === "PUT" &&
          action === "settings"
        )
          data = store.settings(id, input.settings, input.revision);
        else if (
          path.length === 3 &&
          req.method === "PUT" &&
          action === "profile"
        )
          data = store.profile(id, input.business, input.revision);
        else if (
          path.length === 3 &&
          req.method === "POST" &&
          action === "activities"
        )
          data = store.note(
            id,
            input.note,
            input.entityType,
            input.entityId,
            input.revision,
          );
        else {
          fail(404, "Unknown sales endpoint");
          return;
        }
        res.end(JSON.stringify(data));
      } catch (error) {
        fail(
          error instanceof RevisionConflict ? 409 : 400,
          error instanceof Error ? error.message : "Sales operation failed",
        );
      }
    });
    // Preserve the old export as a read-only migration snapshot; never accept
    // stale writes into a second, silently divergent account model.
    server.middlewares.use("/api/research", (req, res) => {
      if (
        !["127.0.0.1", "localhost"].includes(
          req.headers.host?.split(":")[0] ?? "",
        )
      ) {
        res.statusCode = 403;
        res.end("Local workspace only");
        return;
      }
      res.setHeader("Content-Type", "application/json");
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Deprecation", "true");
      if (req.method !== "GET") {
        res.statusCode = 409;
        res.end(
          JSON.stringify({
            error:
              "The 0.1 research API is a read-only migration snapshot. Use the versioned /api/sales workspace API.",
          }),
        );
        return;
      }
      if (!["/", "/export", ""].includes(req.url?.split("?")[0] ?? "")) {
        res.statusCode = 404;
        res.end(JSON.stringify({ error: "Unknown legacy endpoint" }));
        return;
      }
      const old = legacy.read();
      res.statusCode = old ? 200 : 404;
      if (req.url?.startsWith("/export"))
        res.setHeader(
          "Content-Disposition",
          'attachment; filename="legacy-research-0.1.json"',
        );
      res.end(JSON.stringify(old ?? { error: "No legacy research snapshot" }));
    });
  };
  return {
    name: "local-general-sales",
    configureServer: attach,
    configurePreviewServer: attach,
  };
}
