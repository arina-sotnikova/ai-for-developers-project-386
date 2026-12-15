import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import Fastify from "fastify";
import type { FastifyError, FastifyInstance, FastifyServerOptions } from "fastify";
import openapiGlue from "fastify-openapi-glue";
import type { RouteHandlers } from "./generated/fastify.gen.ts";
import type { MeetingType } from "./generated/types.gen.ts";

const buildApp = (options: FastifyServerOptions = {}): FastifyInstance => {
  const app = Fastify(options);
  const meetingTypes: MeetingType[] = [];

  const serviceHandlers: RouteHandlers = {
    listMeetingTypes(_request, reply) {
      reply.code(200).send(meetingTypes);
    },
    createMeetingType(request, reply) {
      const meetingType: MeetingType = {
        id: randomUUID(),
        ...request.body,
      };
      meetingTypes.push(meetingType);
      reply.code(201).send(meetingType);
    },
  };

  app.get("/", async () => ({ status: "ok" }));
  app.setErrorHandler((error: FastifyError, _request, reply) => {
    if (error.validation) {
      return reply.code(400).send({
        error: {
          code: "VALIDATION_ERROR",
          message: error.message,
        },
      });
    }

    return reply.send(error);
  });
  app.register(openapiGlue, {
    specification: fileURLToPath(
      new URL("../../generated/openapi/@typespec/openapi3/openapi.yaml", import.meta.url),
    ),
    serviceHandlers,
  });

  return app;
};

export default buildApp;
