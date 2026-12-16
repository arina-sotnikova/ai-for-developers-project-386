import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import fastifyStatic from "@fastify/static";
import Fastify from "fastify";
import type { FastifyError, FastifyInstance, FastifyServerOptions } from "fastify";
import openapiGlue from "fastify-openapi-glue";
import type { RouteHandlers } from "./generated/fastify.gen.ts";
import type { Booking, MeetingType } from "./generated/types.gen.ts";
import { createAvailableSlots } from "./slots.ts";
import { intervalsOverlap } from "./time-interval.ts";

type AppOptions = FastifyServerOptions & {
  now?: () => Date;
  staticRoot?: string;
};

const buildApp = (options: AppOptions = {}): FastifyInstance => {
  const { now = () => new Date(), staticRoot, ...fastifyOptions } = options;
  const app = Fastify(fastifyOptions);
  app.removeContentTypeParser("text/plain");
  const meetingTypes: MeetingType[] = [];
  const bookings: Booking[] = [];
  const frontendRoot = staticRoot ?? fileURLToPath(new URL("../../frontend/dist", import.meta.url));

  if (existsSync(join(frontendRoot, "index.html"))) {
    app.register(fastifyStatic, { root: frontendRoot });
    app.get("/", async (_request, reply) => reply.sendFile("index.html"));
    app.setNotFoundHandler((request, reply) => {
      if (request.method === "GET" && !request.url.startsWith("/api")) {
        return reply.sendFile("index.html");
      }

      return reply.code(404).send({
        error: "Not Found",
        message: `Route ${request.method}:${request.url} not found`,
        statusCode: 404,
      });
    });
  } else {
    app.get("/", async () => ({ status: "ok" }));
  }

  const serviceHandlers: RouteHandlers = {
    listMeetingTypes(_request, reply) {
      reply.code(200).send(meetingTypes);
    },
    listOwnerMeetings(_request, reply) {
      const currentTime = now().getTime();
      const upcomingMeetings = bookings
        .filter((booking) => Date.parse(booking.startsAt) > currentTime)
        .sort((left, right) => Date.parse(left.startsAt) - Date.parse(right.startsAt));
      reply.code(200).send(upcomingMeetings);
    },
    createMeetingType(request, reply) {
      const meetingType: MeetingType = {
        id: randomUUID(),
        ...request.body,
      };
      meetingTypes.push(meetingType);
      reply.code(201).send(meetingType);
    },
    createBooking(request, reply) {
      const meetingType = meetingTypes.find(
        (candidate) => candidate.id === request.body.meetingTypeId,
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

      const startsAt = Date.parse(request.body.startsAt);
      if (!Number.isFinite(startsAt) || !request.body.startsAt.endsWith("Z")) {
        reply.code(400).send({
          error: {
            code: "VALIDATION_ERROR",
            message: "Booking start must be a valid UTC date-time",
          },
        });
        return;
      }

      const startDateParts = new Intl.DateTimeFormat("en-US", {
        timeZone: "Europe/Moscow",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(new Date(startsAt));
      const datePart = (type: string) =>
        startDateParts.find((part) => part.type === type)?.value ?? "";
      const bookingDate = `${datePart("year")}-${datePart("month")}-${datePart("day")}`;
      const validSlot = createAvailableSlots(meetingType, bookingDate, now()).some(
        (slot) => Date.parse(slot.startsAt) === startsAt,
      );
      if (!validSlot) {
        reply.code(400).send({
          error: {
            code: "VALIDATION_ERROR",
            message: "Booking start is outside the available booking rules",
          },
        });
        return;
      }

      const endsAt = startsAt + meetingType.durationMinutes * 60 * 1000;
      const overlaps = bookings.some((booking) =>
        intervalsOverlap(
          startsAt,
          endsAt,
          Date.parse(booking.startsAt),
          Date.parse(booking.endsAt),
        ),
      );
      if (overlaps) {
        reply.code(409).send({
          error: {
            code: "BOOKING_CONFLICT",
            message: "The requested time overlaps an existing booking",
          },
        });
        return;
      }

      const booking: Booking = {
        id: randomUUID(),
        meetingTypeId: meetingType.id,
        startsAt: new Date(startsAt).toISOString(),
        endsAt: new Date(endsAt).toISOString(),
        guest: request.body.guest,
      };
      bookings.push(booking);
      reply.code(201).send(booking);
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

      const availableSlots = createAvailableSlots(meetingType, request.query.date, now()).filter(
        (slot) =>
          !bookings.some((booking) =>
            intervalsOverlap(
              Date.parse(slot.startsAt),
              Date.parse(slot.endsAt),
              Date.parse(booking.startsAt),
              Date.parse(booking.endsAt),
            ),
          ),
      );
      reply.code(200).send(availableSlots);
    },
  };

  app.setErrorHandler((error: FastifyError, _request, reply) => {
    if (error.validation || error.statusCode === 400 || error.statusCode === 415) {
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
