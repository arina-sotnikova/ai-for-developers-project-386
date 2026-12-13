import { afterAll, expect, test } from "vitest";
import buildApp from "../src/app.ts";

const app = buildApp();

afterAll(() => app.close());

test("GET / responds successfully", async () => {
  const response = await app.inject({
    method: "GET",
    url: "/",
  });

  expect(response.statusCode).toBe(200);
});
