import Fastify from "fastify";
import type { FastifyInstance, FastifyServerOptions } from "fastify";

const buildApp = (options: FastifyServerOptions = {}): FastifyInstance => {
  const app = Fastify(options);

  app.get("/", async () => ({ status: "ok" }));

  return app;
};

export default buildApp;
