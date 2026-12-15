import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createMeetingType, listMeetingTypes } from "./api/generated/sdk.gen.ts";
import type { MeetingType } from "./api/generated/types.gen.ts";
import App from "./App.tsx";

vi.mock("./api/generated/sdk.gen.ts", () => ({
  createMeetingType: vi.fn(),
  listMeetingTypes: vi.fn(),
}));

afterEach(cleanup);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(listMeetingTypes).mockResolvedValue({ data: [], error: undefined });
  sessionStorage.clear();
});

function renderBookingService(path = "/") {
  render(
    <MantineProvider env="test">
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </MantineProvider>,
  );
}

test("shows the BookingService introduction", () => {
  renderBookingService();
  expect(screen.getByRole("heading", { level: 1, name: "Быстрая запись на звонок" })).toBeTruthy();
  expect(screen.getByRole("heading", { level: 2, name: "Calendar" })).toBeTruthy();
  expect(
    screen.getByText(
      "Один экран, понятные слоты, быстрая бронь. Выберите время и запишитесь на звонок без лишних шагов",
    ),
  ).toBeTruthy();
});

test("shows the current booking information", () => {
  renderBookingService();

  expect(
    screen.getByRole("heading", {
      level: 2,
      name: "Что доступно прямо сейчас",
    }),
  ).toBeTruthy();
  expect(
    screen.getByText("Слоты с 09:00 до 18:00 по длительности выбранного типа встречи"),
  ).toBeTruthy();
  expect(screen.getByText("Проверка конфликта при бронировании")).toBeTruthy();
  expect(screen.getByText("Просмотр предстоящих событий в отдельном разделе")).toBeTruthy();
});

test("provides a link to Booking", () => {
  renderBookingService();

  expect(screen.getByRole("link", { name: "Записаться" }).getAttribute("href")).toBe("/booking");
});

test("shows the empty meeting type catalog on Booking", async () => {
  renderBookingService();

  fireEvent.click(screen.getByRole("link", { name: "Записаться" }));

  expect(await screen.findByText("Пока нет доступных типов встречи.")).toBeTruthy();
  expect(listMeetingTypes).toHaveBeenCalledOnce();
});

test("shows meeting type details and keeps the selected type for the next step", async () => {
  const meetingType: MeetingType = {
    id: "5b673c17-41b8-4efb-8a8b-9a3cad8dc563",
    name: "Консультация",
    description: "Обсудить проект",
    durationMinutes: 30,
  };
  const otherMeetingType: MeetingType = {
    id: "6ac5d8a2-cc61-4235-a0af-1eb2ca224488",
    name: "Первичная встреча",
    description: "Знакомство",
    durationMinutes: 60,
  };
  vi.mocked(listMeetingTypes).mockResolvedValue({
    data: [meetingType, otherMeetingType],
    error: undefined,
  });

  const firstRender = render(
    <MantineProvider env="test">
      <MemoryRouter initialEntries={["/booking"]}>
        <App />
      </MemoryRouter>
    </MantineProvider>,
  );

  expect(await screen.findByRole("heading", { name: "Консультация" })).toBeTruthy();
  expect(screen.getByText("Обсудить проект")).toBeTruthy();
  expect(screen.getByText("30 минут")).toBeTruthy();

  const meetingTypeOption = screen.getByRole("button", { name: /Консультация/ });
  const otherMeetingTypeOption = screen.getByRole("button", { name: /Первичная встреча/ });
  expect(otherMeetingTypeOption.getAttribute("aria-pressed")).toBe("false");
  fireEvent.click(meetingTypeOption);
  expect(meetingTypeOption.getAttribute("aria-pressed")).toBe("true");
  expect(listMeetingTypes).toHaveBeenCalledOnce();

  firstRender.unmount();
  renderBookingService("/booking");

  expect(
    (await screen.findByRole("button", { name: /Консультация/ })).getAttribute("aria-pressed"),
  ).toBe("true");
  expect(
    screen.getByRole("button", { name: /Первичная встреча/ }).getAttribute("aria-pressed"),
  ).toBe("false");
});

test("shows the empty Owner meeting type list and its create link", async () => {
  renderBookingService("/owner/meeting-types");

  expect(await screen.findByText("Типов встречи пока нет.")).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Типы встречи" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Создать тип встречи" }).getAttribute("href")).toBe(
    "/owner/meeting-types/new",
  );
  expect(listMeetingTypes).toHaveBeenCalledOnce();
});

test("shows meeting type details in the Owner list", async () => {
  const meetingType: MeetingType = {
    id: "5b673c17-41b8-4efb-8a8b-9a3cad8dc563",
    name: "Консультация",
    description: "Обсудить проект",
    durationMinutes: 30,
  };
  vi.mocked(listMeetingTypes).mockResolvedValue({ data: [meetingType], error: undefined });

  renderBookingService("/owner/meeting-types");

  expect(await screen.findByText("Консультация")).toBeTruthy();
  expect(screen.getByText("Описание")).toBeTruthy();
  expect(screen.getByText("Обсудить проект")).toBeTruthy();
  expect(screen.getByText("Длительность")).toBeTruthy();
  expect(screen.getByText("30 минут")).toBeTruthy();
});

test("keeps form values and shows a validation message when creation fails", async () => {
  vi.mocked(createMeetingType).mockResolvedValue({
    data: undefined,
    error: {
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid meeting type",
      },
    },
  });
  renderBookingService("/owner/meeting-types/new");

  expect(screen.getByLabelText(/^Название/)).toHaveProperty("required", true);
  expect(screen.getByLabelText(/^Описание/)).toHaveProperty("required", true);
  expect(screen.getByLabelText(/^Длительность/)).toHaveProperty("required", true);
  expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
    "15 минут",
    "30 минут",
    "45 минут",
    "60 минут",
  ]);

  fireEvent.change(screen.getByLabelText(/^Название/), { target: { value: "Консультация" } });
  fireEvent.change(screen.getByLabelText(/^Описание/), { target: { value: "Обсудить проект" } });
  fireEvent.change(screen.getByLabelText(/^Длительность/), { target: { value: "30" } });
  fireEvent.click(screen.getByRole("button", { name: "Создать тип встречи" }));

  expect(
    await screen.findByText(
      "Не удалось создать тип встречи. Проверьте введённые данные и попробуйте ещё раз.",
    ),
  ).toBeTruthy();
  expect(screen.getByLabelText(/^Название/)).toHaveProperty("value", "Консультация");
  expect(screen.getByLabelText(/^Описание/)).toHaveProperty("value", "Обсудить проект");
  expect(screen.getByLabelText(/^Длительность/)).toHaveProperty("value", "30");
});

test("returns to the list with the created meeting type and confirmation", async () => {
  const meetingType: MeetingType = {
    id: "5b673c17-41b8-4efb-8a8b-9a3cad8dc563",
    name: "Консультация",
    description: "Обсудить проект",
    durationMinutes: 30,
  };
  vi.mocked(listMeetingTypes)
    .mockResolvedValueOnce({ data: [], error: undefined })
    .mockResolvedValueOnce({ data: [meetingType], error: undefined });
  vi.mocked(createMeetingType).mockResolvedValue({ data: meetingType, error: undefined });
  renderBookingService("/owner/meeting-types");

  fireEvent.click(await screen.findByRole("link", { name: "Создать тип встречи" }));
  fireEvent.change(screen.getByLabelText(/^Название/), { target: { value: meetingType.name } });
  fireEvent.change(screen.getByLabelText(/^Описание/), {
    target: { value: meetingType.description },
  });
  fireEvent.change(screen.getByLabelText(/^Длительность/), {
    target: { value: String(meetingType.durationMinutes) },
  });
  fireEvent.click(screen.getByRole("button", { name: "Создать тип встречи" }));

  expect(await screen.findByText("Тип встречи создан.")).toBeTruthy();
  expect(await screen.findByText(meetingType.name)).toBeTruthy();
  expect(createMeetingType).toHaveBeenCalledWith({
    body: {
      name: meetingType.name,
      description: meetingType.description,
      durationMinutes: meetingType.durationMinutes,
    },
  });
});
