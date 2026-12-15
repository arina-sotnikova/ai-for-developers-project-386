import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import Fastify from "fastify";
import type { FastifyError, FastifyInstance, FastifyServerOptions } from "fastify";
import openapiGlue from "fastify-openapi-glue";
import type { RouteHandlers } from "./generated/fastify.gen.ts";
import type { MeetingType } from "./generated/types.gen.ts";
import { createAvailableSlots } from "./slots.ts";

type AppOptions = FastifyServerOptions & {
  now?: () => Date;
};

const buildApp = (options: AppOptions = {}): FastifyInstance => {
  const { now = () => new Date(), ...fastifyOptions } = options;
  const app = Fastify(fastifyOptions);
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
    listSlots(request, reply) {
      const meetingType = meetingTypes.find(
        (candidate) => candidate.id === request.query.meetingTypeId,
      );
      if (!meetingType) {
        reply.code(404).send({
          error: {
            code: "MEETING_TYPE_NOT_FOUND",
            message: "Meeting type not found",
          },
        });
        return;
      }

      reply.code(200).send(createAvailableSlots(meetingType, request.query.date, now()));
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
