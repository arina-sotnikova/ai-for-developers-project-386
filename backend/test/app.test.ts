import { expect, test } from "vitest";
import buildApp from "../src/app.ts";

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
