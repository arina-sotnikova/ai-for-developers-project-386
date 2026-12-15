import { expect, test } from "vitest";
import buildApp from "../src/app.ts";

const FIXED_NOW = new Date("2026-12-15T06:00:00Z");
const MEETING_TYPE_ID = "5b673c17-41b8-4efb-8a8b-9a3cad8dc563";

async function createMeetingType(
  app: ReturnType<typeof buildApp>,
  durationMinutes: 15 | 30 | 45 | 60,
) {
  return app.inject({
    method: "POST",
    url: "/api/meeting-types",
    payload: {
      name: "Консультация",
      description: "Обсудить проект",
      durationMinutes,
    },
  });
}

test("GET / responds successfully", async () => {
  const app = buildApp();
  const response = await app.inject({
    method: "GET",
    url: "/",
  });

  expect(response.statusCode).toBe(200);
  await app.close();
});

test("GET /api/meeting-types returns an empty list", async () => {
  const app = buildApp();

  const response = await app.inject({
    method: "GET",
    url: "/api/meeting-types",
  });

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual([]);
  await app.close();
});

test("POST /api/meeting-types creates a meeting type and lists it", async () => {
  const app = buildApp();

  const response = await app.inject({
    method: "POST",
    url: "/api/meeting-types",
    payload: {
      name: "Консультация",
      description: "Обсудить проект",
      durationMinutes: 30,
    },
  });

  expect(response.statusCode).toBe(201);
  expect(response.json()).toMatchObject({
    id: expect.stringMatching(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    ),
    name: "Консультация",
    description: "Обсудить проект",
    durationMinutes: 30,
  });

  const listResponse = await app.inject({
    method: "GET",
    url: "/api/meeting-types",
  });

  expect(listResponse.statusCode).toBe(200);
  expect(listResponse.json()).toEqual([response.json()]);
  await app.close();
});

test("POST /api/meeting-types rejects an unsupported duration", async () => {
  const app = buildApp();

  const response = await app.inject({
    method: "POST",
    url: "/api/meeting-types",
    payload: {
      name: "Консультация",
      description: "Обсудить проект",
      durationMinutes: 20,
    },
  });

  expect(response.statusCode).toBe(400);
  expect(response.json()).toMatchObject({
    error: {
      code: "VALIDATION_ERROR",
      message: expect.any(String),
    },
  });
  await app.close();
});

test("POST /api/meeting-types requires all meeting type fields", async () => {
  const app = buildApp();

  const response = await app.inject({
    method: "POST",
    url: "/api/meeting-types",
    payload: {
      name: "Консультация",
      durationMinutes: 30,
    },
  });

  expect(response.statusCode).toBe(400);
  expect(response.json()).toMatchObject({
    error: {
      code: "VALIDATION_ERROR",
      message: expect.any(String),
    },
  });
  await app.close();
});

test("GET /api/slots offers future weekday starts in 15-minute steps", async () => {
  const app = buildApp({ now: () => new Date(FIXED_NOW) });
  const meetingType = await createMeetingType(app, 15);

  const response = await app.inject({
    method: "GET",
    url: `/api/slots?meetingTypeId=${meetingType.json().id}&date=2026-12-15`,
  });

  expect(response.statusCode).toBe(200);
  expect(response.json()).toHaveLength(35);
  expect(response.json()[0]).toEqual({
    startsAt: "2026-12-15T06:15:00.000Z",
    endsAt: "2026-12-15T06:30:00.000Z",
  });
  expect(response.json().slice(1, 3)).toEqual([
    {
      startsAt: "2026-12-15T06:30:00.000Z",
      endsAt: "2026-12-15T06:45:00.000Z",
    },
    {
      startsAt: "2026-12-15T06:45:00.000Z",
      endsAt: "2026-12-15T07:00:00.000Z",
    },
  ]);
  expect(response.json().at(-1)).toEqual({
    startsAt: "2026-12-15T14:45:00.000Z",
    endsAt: "2026-12-15T15:00:00.000Z",
  });
  await app.close();
});

test("GET /api/slots respects duration, working hours, weekdays, and the 14-day window", async () => {
  const app = buildApp({ now: () => new Date(FIXED_NOW) });
  const meetingType = await createMeetingType(app, 60);
  const meetingTypeId = meetingType.json().id as string;
  const querySlots = (date: string) =>
    app.inject({
      method: "GET",
      url: `/api/slots?meetingTypeId=${meetingTypeId}&date=${date}`,
    });

  const lastIncludedDay = await querySlots("2026-12-28");
  const outsideWindow = await querySlots("2026-12-29");
  const pastDay = await querySlots("2026-12-14");
  const weekend = await querySlots("2026-12-19");

  expect(lastIncludedDay.statusCode).toBe(200);
  expect(lastIncludedDay.json()).toHaveLength(33);
  expect(lastIncludedDay.json()[0]).toEqual({
    startsAt: "2026-12-28T06:00:00.000Z",
    endsAt: "2026-12-28T07:00:00.000Z",
  });
  expect(lastIncludedDay.json().at(-1)).toEqual({
    startsAt: "2026-12-28T14:00:00.000Z",
    endsAt: "2026-12-28T15:00:00.000Z",
  });
  expect(outsideWindow.json()).toEqual([]);
  expect(pastDay.json()).toEqual([]);
  expect(weekend.json()).toEqual([]);
  await app.close();
});

test("GET /api/slots uses the selected meeting type duration", async () => {
  const app = buildApp({ now: () => new Date(FIXED_NOW) });

  for (const [durationMinutes, lastStart] of [
    [30, "2026-12-16T14:30:00.000Z"],
    [45, "2026-12-16T14:15:00.000Z"],
  ] as const) {
    const meetingType = await createMeetingType(app, durationMinutes);
    const response = await app.inject({
      method: "GET",
      url: `/api/slots?meetingTypeId=${meetingType.json().id}&date=2026-12-16`,
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().at(-1)).toMatchObject({
      startsAt: lastStart,
      endsAt: "2026-12-16T15:00:00.000Z",
    });
  }

  await app.close();
});

test("GET /api/slots returns 404 for an unknown meeting type", async () => {
  const app = buildApp({ now: () => new Date(FIXED_NOW) });

  const response = await app.inject({
    method: "GET",
    url: `/api/slots?meetingTypeId=${MEETING_TYPE_ID}&date=2026-12-16`,
  });

  expect(response.statusCode).toBe(404);
  expect(response.json()).toMatchObject({
    error: {
      code: "MEETING_TYPE_NOT_FOUND",
      message: expect.any(String),
    },
  });
  await app.close();
});
