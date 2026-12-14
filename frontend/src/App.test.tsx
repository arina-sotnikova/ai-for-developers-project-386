import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, test } from "vitest";
import App from "./App.tsx";

afterEach(cleanup);

test("shows the BookingService introduction", () => {
  render(
    <MantineProvider env="test">
      <MemoryRouter>
        <App />
      </MemoryRouter>
    </MantineProvider>,
  );

  expect(screen.getByRole("heading", { level: 1, name: "Быстрая запись на звонок" })).toBeTruthy();
  expect(screen.getByRole("heading", { level: 2, name: "Calendar" })).toBeTruthy();
  expect(
    screen.getByText(
      "Один экран, понятные слоты, быстрая бронь. Выберите время и запишитесь на звонок без лишних шагов",
    ),
  ).toBeTruthy();
});

test("shows the current booking information", () => {
  render(
    <MantineProvider env="test">
      <MemoryRouter>
        <App />
      </MemoryRouter>
    </MantineProvider>,
  );

  expect(
    screen.getByRole("heading", {
      level: 2,
      name: "Что доступно прямо сейчас",
    }),
  ).toBeTruthy();
  expect(screen.getByText("Фиксированные 30-минутные слоты с 09:00 до 18:00")).toBeTruthy();
  expect(screen.getByText("Проверка конфликта при бронировании")).toBeTruthy();
  expect(screen.getByText("Просмотр предстоящих событий в отдельном разделе")).toBeTruthy();
});

test("provides a link to Booking", () => {
  render(
    <MantineProvider env="test">
      <MemoryRouter>
        <App />
      </MemoryRouter>
    </MantineProvider>,
  );

  expect(screen.getByRole("link", { name: "Записаться" }).getAttribute("href")).toBe("/booking");
});

test("navigates Guest to the Booking placeholder", async () => {
  render(
    <MantineProvider env="test">
      <MemoryRouter>
        <App />
      </MemoryRouter>
    </MantineProvider>,
  );

  fireEvent.click(screen.getByRole("link", { name: "Записаться" }));

  expect(await screen.findByText("Запись на звонок появится позже.")).toBeTruthy();
});
