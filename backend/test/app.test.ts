import { expect, test } from "vitest";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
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

async function createBooking(
  app: ReturnType<typeof buildApp>,
  meetingTypeId: string,
  startsAt = "2026-12-15T06:15:00Z",
  guest = { name: "Анна Иванова", email: "anna@example.com" },
) {
  return app.inject({
    method: "POST",
    url: "/api/bookings",
    payload: { meetingTypeId, startsAt, guest },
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

test("serves built pages and assets from one origin", async () => {
  const staticRoot = await mkdtemp(join(tmpdir(), "booking-frontend-"));
  await mkdir(join(staticRoot, "assets"));
  await writeFile(
    join(staticRoot, "index.html"),
    '<!doctype html><html><body><div id="root"></div></body></html>',
  );
  await writeFile(join(staticRoot, "assets", "app.js"), "window.bookingApp = true;");
  const app = buildApp({ staticRoot });

  try {
    const [home, ownerMeetings, asset] = await Promise.all([
      app.inject({ method: "GET", url: "/" }),
      app.inject({ method: "GET", url: "/owner/meetings" }),
      app.inject({ method: "GET", url: "/assets/app.js" }),
    ]);

    expect(home.statusCode).toBe(200);
    expect(home.headers["content-type"]).toContain("text/html");
    expect(home.body).toContain('<div id="root"></div>');
    expect(ownerMeetings.statusCode).toBe(200);
    expect(ownerMeetings.headers["content-type"]).toContain("text/html");
    expect(ownerMeetings.body).toContain('<div id="root"></div>');
    expect(asset.statusCode).toBe(200);
    expect(asset.body).toBe("window.bookingApp = true;");
  } finally {
    await app.close();
    await rm(staticRoot, { recursive: true, force: true });
  }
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

test("GET /api/owner/meetings returns an empty list", async () => {
  const app = buildApp({ now: () => new Date(FIXED_NOW) });

  const response = await app.inject({
    method: "GET",
    url: "/api/owner/meetings",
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

test("POST /api/meeting-types rejects whitespace-only name or description", async () => {
  const app = buildApp();
  const requests = [
    { name: "   ", description: "Описание" },
    { name: "Тип встречи", description: "   " },
  ];

  for (const fields of requests) {
    const response = await app.inject({
      method: "POST",
      url: "/api/meeting-types",
      payload: { ...fields, durationMinutes: 30 },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({
      error: {
        code: "VALIDATION_ERROR",
        message: expect.any(String),
      },
    });
  }
  await app.close();
});

test("POST /api/meeting-types rejects a non-JSON body and does not save it", async () => {
  const app = buildApp();

  const response = await app.inject({
    method: "POST",
    url: "/api/meeting-types",
    headers: { "content-type": "text/plain" },
    payload: "x",
  });

  expect(response.statusCode).toBe(400);
  expect(response.json()).toMatchObject({
    error: {
      code: "VALIDATION_ERROR",
      message: expect.any(String),
    },
  });

  const listResponse = await app.inject({
    method: "GET",
    url: "/api/meeting-types",
  });

  expect(listResponse.statusCode).toBe(200);
  expect(listResponse.json()).toEqual([]);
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

test("GET /api/slots returns 400 VALIDATION_ERROR for an invalid or missing date", async () => {
  const app = buildApp({ now: () => new Date(FIXED_NOW) });
  const meetingType = await createMeetingType(app, 15);
  const meetingTypeId = meetingType.json().id;
  const responses = await Promise.all([
    app.inject({
      method: "GET",
      url: `/api/slots?meetingTypeId=${meetingTypeId}&date=not-a-date`,
    }),
    app.inject({
      method: "GET",
      url: `/api/slots?meetingTypeId=${meetingTypeId}`,
    }),
  ]);

  for (const response of responses) {
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({
      error: {
        code: "VALIDATION_ERROR",
        message: expect.any(String),
      },
    });
  }
  await app.close();
});

test("POST /api/bookings creates a booking with its server-calculated end", async () => {
  const app = buildApp({ now: () => new Date(FIXED_NOW) });
  const meetingType = await createMeetingType(app, 30);

  const response = await createBooking(app, meetingType.json().id);

  expect(response.statusCode).toBe(201);
  expect(response.json()).toMatchObject({
    id: expect.stringMatching(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    ),
    meetingTypeId: meetingType.json().id,
    startsAt: "2026-12-15T06:15:00.000Z",
    endsAt: "2026-12-15T06:45:00.000Z",
    guest: { name: "Анна Иванова", email: "anna@example.com" },
  });
  await app.close();
});

test("POST /api/bookings returns 400 VALIDATION_ERROR for a malformed JSON body", async () => {
  const app = buildApp();

  for (const payload of ["{not json", ""]) {
    const response = await app.inject({
      method: "POST",
      url: "/api/bookings",
      headers: { "content-type": "application/json" },
      payload,
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({
      error: {
        code: "VALIDATION_ERROR",
        message: expect.any(String),
      },
    });
  }
  await app.close();
});

test("GET /api/owner/meetings returns future bookings in ascending order with guest data", async () => {
  let currentTime = new Date(FIXED_NOW);
  const app = buildApp({ now: () => new Date(currentTime) });
  const firstMeetingType = await createMeetingType(app, 15);
  const secondMeetingType = await createMeetingType(app, 15);

  await createBooking(app, firstMeetingType.json().id, "2026-12-15T06:15:00Z", {
    name: "Анна Иванова",
    email: "anna@example.com",
  });
  await createBooking(app, secondMeetingType.json().id, "2026-12-15T06:45:00Z", {
    name: "Борис Петров",
    email: "boris@example.com",
  });
  await createBooking(app, firstMeetingType.json().id, "2026-12-15T07:15:00Z", {
    name: "Вера Сидорова",
    email: "vera@example.com",
  });
  await createBooking(app, secondMeetingType.json().id, "2026-12-15T07:00:00Z", {
    name: "Глеб Смирнов",
    email: "gleb@example.com",
  });

  currentTime = new Date("2026-12-15T06:45:00Z");
  const response = await app.inject({
    method: "GET",
    url: "/api/owner/meetings",
  });

  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual([
    expect.objectContaining({
      id: expect.stringMatching(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      ),
      meetingTypeId: secondMeetingType.json().id,
      startsAt: "2026-12-15T07:00:00.000Z",
      endsAt: "2026-12-15T07:15:00.000Z",
      guest: { name: "Глеб Смирнов", email: "gleb@example.com" },
    }),
    expect.objectContaining({
      id: expect.stringMatching(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      ),
      meetingTypeId: firstMeetingType.json().id,
      startsAt: "2026-12-15T07:15:00.000Z",
      endsAt: "2026-12-15T07:30:00.000Z",
      guest: { name: "Вера Сидорова", email: "vera@example.com" },
    }),
  ]);
  await app.close();
});

test("POST /api/bookings rejects invalid guest data and invalid starts", async () => {
  const app = buildApp({ now: () => new Date(FIXED_NOW) });
  const meetingType = await createMeetingType(app, 30);

  const invalidGuest = await createBooking(app, meetingType.json().id, "2026-12-15T06:15:00Z", {
    name: "",
    email: "not-an-email",
  });
  const invalidStart = await createBooking(app, meetingType.json().id, "2026-12-15T06:10:00Z");

  for (const response of [invalidGuest, invalidStart]) {
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({
      error: { code: "VALIDATION_ERROR", message: expect.any(String) },
    });
  }
  await app.close();
});

test("POST /api/bookings returns 404 for an unknown meeting type", async () => {
  const app = buildApp({ now: () => new Date(FIXED_NOW) });

  const response = await createBooking(app, MEETING_TYPE_ID);

  expect(response.statusCode).toBe(404);
  expect(response.json()).toMatchObject({
    error: { code: "MEETING_TYPE_NOT_FOUND", message: expect.any(String) },
  });
  await app.close();
});

test("POST /api/bookings rejects a 30-minute 10:30 Moscow booking overlapping a 60-minute 10:00 booking of another type", async () => {
  const app = buildApp({ now: () => new Date(FIXED_NOW) });
  const hourLong = await createMeetingType(app, 60);
  const halfHour = await createMeetingType(app, 30);

  const existing = await createBooking(app, hourLong.json().id, "2026-12-15T07:00:00Z");
  const overlapping = await createBooking(app, halfHour.json().id, "2026-12-15T07:30:00Z");

  expect(existing.statusCode).toBe(201);
  expect(existing.json().endsAt).toBe("2026-12-15T08:00:00.000Z");
  expect(overlapping.statusCode).toBe(409);
  expect(overlapping.json()).toMatchObject({
    error: { code: "BOOKING_CONFLICT", message: expect.any(String) },
  });
  await app.close();
});

test("POST /api/bookings allows adjacent bookings", async () => {
  const app = buildApp({ now: () => new Date(FIXED_NOW) });
  const meetingType = await createMeetingType(app, 30);

  const first = await createBooking(app, meetingType.json().id, "2026-12-15T06:15:00Z");
  const adjacent = await createBooking(app, meetingType.json().id, "2026-12-15T06:45:00Z");

  expect(first.statusCode).toBe(201);
  expect(adjacent.statusCode).toBe(201);
  await app.close();
});

test("simultaneous POST /api/bookings requests create only one booking", async () => {
  const app = buildApp({ now: () => new Date(FIXED_NOW) });
  const meetingType = await createMeetingType(app, 30);

  const responses = await Promise.all([
    createBooking(app, meetingType.json().id),
    createBooking(app, meetingType.json().id),
  ]);

  expect(responses.map((response) => response.statusCode).sort()).toEqual([201, 409]);
  await app.close();
});

test("GET /api/slots excludes slots overlapping a booking", async () => {
  const app = buildApp({ now: () => new Date(FIXED_NOW) });
  const bookedMeetingType = await createMeetingType(app, 60);
  const requestedMeetingType = await createMeetingType(app, 30);

  await createBooking(app, bookedMeetingType.json().id, "2026-12-15T07:00:00Z");
  const response = await app.inject({
    method: "GET",
    url: `/api/slots?meetingTypeId=${requestedMeetingType.json().id}&date=2026-12-15`,
  });

  expect(response.statusCode).toBe(200);
  expect(response.json().map((slot: { startsAt: string }) => slot.startsAt)).not.toContain(
    "2026-12-15T06:45:00.000Z",
  );
  expect(response.json().map((slot: { startsAt: string }) => slot.startsAt)).not.toContain(
    "2026-12-15T07:00:00.000Z",
  );
  expect(response.json().map((slot: { startsAt: string }) => slot.startsAt)).not.toContain(
    "2026-12-15T07:30:00.000Z",
  );
  expect(response.json().map((slot: { startsAt: string }) => slot.startsAt)).toContain(
    "2026-12-15T06:30:00.000Z",
  );
  expect(response.json().map((slot: { startsAt: string }) => slot.startsAt)).toContain(
    "2026-12-15T08:00:00.000Z",
  );
  await app.close();
});
