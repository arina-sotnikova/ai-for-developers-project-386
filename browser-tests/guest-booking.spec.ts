import { expect, test } from "@playwright/test";

const backendUrl = "http://127.0.0.1:3100";
const fixedNow = new Date("2026-12-15T06:00:00.000Z");

test("guest completes a booking from the home page to confirmation", async ({ page, request }) => {
  const meetingTypeResponse = await request.post(`${backendUrl}/api/meeting-types`, {
    data: {
      name: "Знакомство с командой",
      description: "Короткий вводный звонок",
      durationMinutes: 30,
    },
  });
  expect(meetingTypeResponse.status()).toBe(201);

  await page.clock.install({ time: fixedNow });
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Быстрая запись на звонок" })).toBeVisible();
  await page.getByRole("link", { name: "Записаться" }).click();

  await expect(page.getByRole("heading", { name: "Выберите тип встречи" })).toBeVisible();
  await page.getByRole("button", { name: /Знакомство с командой/ }).click();
  await page.getByRole("button", { name: "15 декабря", exact: true }).click();
  await page.getByRole("button", { name: "09:15", exact: true }).click();
  await page.getByRole("button", { name: "Продолжить" }).click();

  await expect(page.getByRole("heading", { name: "Ваши данные" })).toBeVisible();
  await page.getByRole("textbox", { name: "Ваше имя" }).fill("Алексей Гость");
  await page.getByRole("textbox", { name: "Email" }).fill("guest@example.com");
  await page.getByRole("button", { name: "Записаться" }).click();

  await expect(page.getByRole("heading", { name: "Запись подтверждена" })).toBeVisible();
  const confirmation = page.locator("dl");
  await expect(confirmation.getByText("Знакомство с командой", { exact: true })).toBeVisible();
  await expect(confirmation.getByText("15 декабря", { exact: true })).toBeVisible();
  await expect(confirmation.getByText("09:15", { exact: true })).toBeVisible();
  await expect(confirmation.getByText("Алексей Гость", { exact: true })).toBeVisible();
  await expect(confirmation.getByText("guest@example.com", { exact: true })).toBeVisible();
});
