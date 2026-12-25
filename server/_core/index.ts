import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { publicPlatformScript } from "./publicConfig";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { handleDarknoteApi } from "../textApi";
import { MysqlTextStore } from "../mysqlTextStore";

async function startServer() {
  const app = express();
  const server = createServer(app);
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/platform/config.js", (_req, res) => {
    res
      .set("Cache-Control", "no-store")
      .type("application/javascript")
      .send(publicPlatformScript());
  });
  registerOAuthRoutes(app);
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  app.use("/api", async (req, res) => {
    try {
      const forwardedHost = req.get("x-forwarded-host")?.split(",")[0]?.trim();
      const host = forwardedHost || req.get("host") || "localhost";
      const forwardedProtocol = req
        .get("x-forwarded-proto")
        ?.split(",")[0]
        ?.trim();
      const protocol = forwardedProtocol || req.protocol;
      const requestUrl = new URL(
        req.originalUrl,
        `${protocol}://${host}`
      ).toString();
      const result = await handleDarknoteApi(
        {
          method: req.method,
          url: requestUrl,
          cookie: req.get("cookie") ?? "",
          origin: req.get("origin") ?? null,
          body: req.body,
        },
        new MysqlTextStore(),
        process.env
      );
      res.set("Cache-Control", "no-store");
      res.set("X-Content-Type-Options", "nosniff");
      res.set("Referrer-Policy", "same-origin");
      if (result.setCookie) res.set("Set-Cookie", result.setCookie);
      res.status(result.status).json(result.body);
    } catch (error) {
      console.error("Darknote API failed:", error);
      res
        .status(500)
        .json({ error: "Não foi possível concluir a solicitação." });
    }
  });
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const port = Number(process.env.PORT || "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("Invalid PORT");
  server.on("error", error => {
    console.error("Server failed:", error.message);
    process.exit(1);
  });
  server.listen(port, "0.0.0.0", () =>
    console.log(`Server listening on port ${port}`)
  );
}

startServer().catch(error => {
  console.error(error);
  process.exit(1);
});
