import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  createBooking,
  createMeetingType,
  listMeetingTypes,
  listOwnerMeetings,
  listSlots,
} from "./api/generated/sdk.gen.ts";
import type { Booking, MeetingType, TimeSlot } from "./api/generated/types.gen.ts";
import App from "./App.tsx";

vi.mock("./api/generated/sdk.gen.ts", () => ({
  createBooking: vi.fn(),
  createMeetingType: vi.fn(),
  listMeetingTypes: vi.fn(),
  listOwnerMeetings: vi.fn(),
  listSlots: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  vi.mocked(listMeetingTypes).mockResolvedValue({ data: [], error: undefined });
  vi.mocked(listOwnerMeetings).mockResolvedValue({ data: [], error: undefined });
  vi.mocked(listSlots).mockResolvedValue({ data: [], error: undefined });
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

async function openGuestDetails() {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-15T06:00:00Z"));
  const meetingType: MeetingType = {
    id: "5b673c17-41b8-4efb-8a8b-9a3cad8dc563",
    name: "Консультация",
    description: "Обсудить проект",
    durationMinutes: 30,
  };
  const slot: TimeSlot = {
    startsAt: "2026-12-15T06:15:00.000Z",
    endsAt: "2026-12-15T06:45:00.000Z",
  };
  vi.mocked(listMeetingTypes).mockResolvedValue({ data: [meetingType], error: undefined });
  vi.mocked(listSlots).mockImplementation(({ query }) =>
    Promise.resolve({
      data: query.date === "2026-12-15" ? [slot] : [],
      error: undefined,
    }),
  );
  renderBookingService("/booking");

  fireEvent.click(await screen.findByRole("button", { name: /Консультация/ }));
  const dateButton = await screen.findByRole("button", { name: "15 декабря" });
  await waitFor(() => expect(dateButton).toHaveProperty("disabled", false));
  fireEvent.click(dateButton);
  const guestTime = new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(slot.startsAt));
  fireEvent.click(await screen.findByRole("button", { name: guestTime }));
  fireEvent.click(screen.getByRole("button", { name: "Продолжить" }));

  expect(await screen.findByLabelText(/^Ваше имя/)).toBeTruthy();
  return { meetingType, slot, guestTime };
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
  expect(screen.getByRole("button", { name: "Продолжить" })).toHaveProperty("disabled", true);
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

test("shows the 14-day calendar, available days, selected date and guest-local slot time", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-15T06:00:00Z"));
  vi.stubEnv("TZ", "Pacific/Honolulu");
  const meetingType: MeetingType = {
    id: "5b673c17-41b8-4efb-8a8b-9a3cad8dc563",
    name: "Консультация",
    description: "Обсудить проект",
    durationMinutes: 30,
  };
  const slot = {
    startsAt: "2026-12-15T06:15:00.000Z",
    endsAt: "2026-12-15T06:45:00.000Z",
  };
  vi.mocked(listMeetingTypes).mockResolvedValue({ data: [meetingType], error: undefined });
  vi.mocked(listSlots).mockImplementation(({ query }) =>
    Promise.resolve({
      data: query.date === "2026-12-15" || query.date === "2026-12-28" ? [slot] : [],
      error: undefined,
    }),
  );
  renderBookingService("/booking");

  fireEvent.click(await screen.findByRole("button", { name: /Консультация/ }));
  const calendar = screen.getByRole("region", { name: "Выберите день" });
  const dateButtons = within(calendar).getAllByRole("button");

  expect(dateButtons).toHaveLength(14);
  await waitFor(() =>
    expect(within(calendar).getByRole("button", { name: "15 декабря" })).toHaveProperty(
      "disabled",
      false,
    ),
  );
  expect(within(calendar).getByRole("button", { name: "15 декабря" })).toHaveProperty(
    "disabled",
    false,
  );
  expect(within(calendar).getByRole("button", { name: "16 декабря" })).toHaveProperty(
    "disabled",
    true,
  );
  expect(within(calendar).getByRole("button", { name: "19 декабря" })).toHaveProperty(
    "disabled",
    true,
  );
  expect(within(calendar).getByRole("button", { name: "28 декабря" })).toHaveProperty(
    "disabled",
    false,
  );
  expect(screen.getByRole("button", { name: "Продолжить" })).toHaveProperty("disabled", true);

  fireEvent.click(within(calendar).getByRole("button", { name: "15 декабря" }));
  expect(await screen.findByText("Свободно: 1")).toBeTruthy();
  expect(screen.getByText("Выбранная дата: 15 декабря")).toBeTruthy();
  const expectedGuestTime = new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(slot.startsAt));
  fireEvent.click(screen.getByRole("button", { name: expectedGuestTime }));
  const expectedGuestDate = new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "long",
  }).format(new Date(slot.startsAt));
  expect(screen.getByText(`Выбранная дата: ${expectedGuestDate}`)).toBeTruthy();
  expect(screen.getByText(`Выбранное время: ${expectedGuestTime}`)).toBeTruthy();
  expect(screen.getByRole("button", { name: "Продолжить" })).toHaveProperty("disabled", false);
  expect(screen.queryByText(/Длительности в дне/)).toBeNull();
  expect(listSlots).toHaveBeenCalledWith({
    query: {
      date: "2026-12-15",
      meetingTypeId: meetingType.id,
    },
  });
});

test("clears the selected date and slot when the meeting type changes", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-15T06:00:00Z"));
  const meetingTypes: MeetingType[] = [
    {
      id: "5b673c17-41b8-4efb-8a8b-9a3cad8dc563",
      name: "Консультация",
      description: "Обсудить проект",
      durationMinutes: 30,
    },
    {
      id: "6ac5d8a2-cc61-4235-a0af-1eb2ca224488",
      name: "Первая встреча",
      description: "Знакомство",
      durationMinutes: 60,
    },
  ];
  const slot = {
    startsAt: "2026-12-15T06:15:00.000Z",
    endsAt: "2026-12-15T06:45:00.000Z",
  };
  vi.mocked(listMeetingTypes).mockResolvedValue({ data: meetingTypes, error: undefined });
  vi.mocked(listSlots).mockImplementation(({ query }) =>
    Promise.resolve({
      data: query.date === "2026-12-15" ? [slot] : [],
      error: undefined,
    }),
  );
  renderBookingService("/booking");

  fireEvent.click(await screen.findByRole("button", { name: /Консультация/ }));
  const calendar = screen.getByRole("region", { name: "Выберите день" });
  const dateButton = within(calendar).getByRole("button", { name: "15 декабря" });
  await waitFor(() => expect(dateButton).toHaveProperty("disabled", false));
  fireEvent.click(dateButton);
  fireEvent.click(
    screen.getByRole("button", {
      name: new Intl.DateTimeFormat(undefined, {
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(new Date(slot.startsAt)),
    }),
  );

  fireEvent.click(screen.getByRole("button", { name: /Первая встреча/ }));

  expect(screen.queryByText("Выбранная дата: 15 декабря")).toBeNull();
  expect(screen.queryByText(/Выбранное время:/)).toBeNull();
  expect(screen.getByRole("button", { name: "Продолжить" })).toHaveProperty("disabled", true);
  expect(screen.getByRole("button", { name: /Первая встреча/ }).getAttribute("aria-pressed")).toBe(
    "true",
  );
});

test("rechecks a selected slot and keeps the day when that slot is no longer available", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-15T06:00:00Z"));
  const meetingType: MeetingType = {
    id: "5b673c17-41b8-4efb-8a8b-9a3cad8dc563",
    name: "Консультация",
    description: "Обсудить проект",
    durationMinutes: 30,
  };
  const slot = {
    startsAt: "2026-12-15T06:15:00.000Z",
    endsAt: "2026-12-15T06:45:00.000Z",
  };
  let todayRequests = 0;
  vi.mocked(listMeetingTypes).mockResolvedValue({ data: [meetingType], error: undefined });
  vi.mocked(listSlots).mockImplementation(({ query }) => {
    if (query.date !== "2026-12-15") {
      return Promise.resolve({ data: [], error: undefined });
    }

    todayRequests += 1;
    return Promise.resolve({
      data: todayRequests === 1 ? [slot] : [],
      error: undefined,
    });
  });
  renderBookingService("/booking");

  fireEvent.click(await screen.findByRole("button", { name: /Консультация/ }));
  const dateButton = await screen.findByRole("button", { name: "15 декабря" });
  await waitFor(() => expect(dateButton).toHaveProperty("disabled", false));
  fireEvent.click(dateButton);
  const expectedGuestTime = new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(slot.startsAt));
  fireEvent.click(await screen.findByRole("button", { name: expectedGuestTime }));
  fireEvent.click(screen.getByRole("button", { name: "Продолжить" }));

  expect(await screen.findByText("Это время уже занято. Выберите другой слот.")).toBeTruthy();
  expect(screen.getByText("Выбранная дата: 15 декабря")).toBeTruthy();
  expect(dateButton.getAttribute("aria-pressed")).toBe("true");
  expect(screen.queryByText(`Выбранное время: ${expectedGuestTime}`)).toBeNull();
  expect(screen.getByRole("button", { name: "Продолжить" })).toHaveProperty("disabled", true);
  expect(todayRequests).toBe(2);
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

test("shows upcoming Owner meetings in Moscow time without guest email", async () => {
  vi.stubEnv("TZ", "Pacific/Honolulu");
  const meetingType: MeetingType = {
    id: "5b673c17-41b8-4efb-8a8b-9a3cad8dc563",
    name: "Консультация",
    description: "Обсудить проект",
    durationMinutes: 30,
  };
  vi.mocked(listMeetingTypes).mockResolvedValue({ data: [meetingType], error: undefined });
  vi.mocked(listOwnerMeetings).mockResolvedValue({
    data: [
      {
        id: "a7fd66c0-f2fd-4e50-a669-6109df2b1d5e",
        meetingTypeId: meetingType.id,
        startsAt: "2026-12-15T06:00:00.000Z",
        endsAt: "2026-12-15T06:30:00.000Z",
        guest: { name: "Анна Иванова", email: "anna@example.com" },
      },
    ],
    error: undefined,
  });

  renderBookingService("/owner/meetings");

  expect(await screen.findByRole("heading", { name: "Предстоящие встречи" })).toBeTruthy();
  expect(screen.getByText("Тип встречи").nextElementSibling?.textContent).toBe("Консультация");
  expect(screen.getByText("Дата").nextElementSibling?.textContent).toBe("15 декабря");
  expect(screen.getByText("Время").nextElementSibling?.textContent).toBe("09:00");
  expect(screen.getByText("Имя Гостя").nextElementSibling?.textContent).toBe("Анна Иванова");
  expect(screen.queryByText("anna@example.com")).toBeNull();
  expect(listOwnerMeetings).toHaveBeenCalledOnce();
});

test("shows the empty Owner upcoming meetings message", async () => {
  renderBookingService("/owner/meetings");

  expect(await screen.findByText("Предстоящих встреч пока нет.")).toBeTruthy();
  expect(listOwnerMeetings).toHaveBeenCalledOnce();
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

test("validates guest details and submits the booking to the confirmation page", async () => {
  vi.stubEnv("TZ", "Pacific/Honolulu");
  const { meetingType, slot } = await openGuestDetails();
  const booking: Booking = {
    id: "a7fd66c0-f2fd-4e50-a669-6109df2b1d5e",
    meetingTypeId: meetingType.id,
    startsAt: slot.startsAt,
    endsAt: slot.endsAt,
    guest: { name: "Анна Иванова", email: "anna@example.com" },
  };
  vi.mocked(createBooking).mockResolvedValue({ data: booking, error: undefined });
  const nameInput = screen.getByLabelText(/^Ваше имя/);
  const emailInput = screen.getByLabelText(/^Email/);

  fireEvent.blur(nameInput);
  fireEvent.blur(emailInput);
  expect(await screen.findByText("Введите имя.")).toBeTruthy();
  expect(screen.getByText("Введите email.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Записаться" })).toHaveProperty("disabled", true);

  fireEvent.change(nameInput, { target: { value: "Анна Иванова" } });
  fireEvent.change(emailInput, { target: { value: "not-an-email" } });
  fireEvent.blur(emailInput);
  expect(await screen.findByText("Введите корректный email.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Записаться" })).toHaveProperty("disabled", true);

  fireEvent.change(emailInput, { target: { value: "anna@example.com" } });
  fireEvent.keyDown(emailInput, { key: "Enter", code: "Enter", charCode: 13 });
  fireEvent.submit(nameInput.closest("form")!);

  expect(await screen.findByRole("heading", { name: "Запись подтверждена" })).toBeTruthy();
  expect(screen.getByText("Консультация")).toBeTruthy();
  const expectedDate = new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "long",
  }).format(new Date(slot.startsAt));
  const expectedTime = new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(slot.startsAt));
  expect(screen.getByText("Дата").nextElementSibling?.textContent).toBe(expectedDate);
  expect(screen.getByText("Время").nextElementSibling?.textContent).toBe(expectedTime);
  expect(screen.getByText("Анна Иванова")).toBeTruthy();
  expect(screen.getByText("anna@example.com")).toBeTruthy();
  expect(createBooking).toHaveBeenCalledWith({
    body: {
      meetingTypeId: meetingType.id,
      startsAt: slot.startsAt,
      guest: { name: "Анна Иванова", email: "anna@example.com" },
    },
  });
});

test("returns to Booking when guest details are opened without a selected slot", async () => {
  renderBookingService("/booking/guest-details");

  expect(await screen.findByRole("heading", { name: "Выберите тип встречи" })).toBeTruthy();
  expect(screen.queryByLabelText(/^Ваше имя/)).toBeNull();
});

test.each([
  ["BOOKING_CONFLICT", "Это время уже занято. Выберите другой слот."],
  [
    "VALIDATION_ERROR",
    "Выбранное время больше недоступно. Вернитесь назад и выберите другой слот.",
  ],
] as const)("keeps guest data and explains a %s response", async (code, message) => {
  const { guestTime } = await openGuestDetails();
  const error =
    code === "BOOKING_CONFLICT"
      ? {
          error: {
            code: "BOOKING_CONFLICT" as const,
            message: "do not show this technical message",
          },
        }
      : {
          error: {
            code: "VALIDATION_ERROR" as const,
            message: "do not show this technical message",
          },
        };
  vi.mocked(createBooking).mockResolvedValue({
    data: undefined,
    error,
  });
  fireEvent.change(screen.getByLabelText(/^Ваше имя/), {
    target: { value: "Анна Иванова" },
  });
  fireEvent.change(screen.getByLabelText(/^Email/), { target: { value: "anna@example.com" } });
  fireEvent.click(screen.getByRole("button", { name: "Записаться" }));

  expect(await screen.findByText(message)).toBeTruthy();
  expect(screen.queryByText("do not show this technical message")).toBeNull();
  expect(screen.getByLabelText(/^Ваше имя/)).toHaveProperty("value", "Анна Иванова");
  expect(screen.getByLabelText(/^Email/)).toHaveProperty("value", "anna@example.com");

  fireEvent.click(screen.getByRole("link", { name: "Назад" }));
  expect(await screen.findByRole("heading", { name: "Выберите тип встречи" })).toBeTruthy();
  expect(screen.getByRole("button", { name: /Консультация/ }).getAttribute("aria-pressed")).toBe(
    "true",
  );
  expect(screen.queryByText(/^Выбранная дата:/)).toBeNull();
  expect(screen.queryByText("Выбранное время:")).toBeNull();
  const dateButton = screen.getByRole("button", { name: "15 декабря" });
  await waitFor(() => expect(dateButton).toHaveProperty("disabled", false));
  fireEvent.click(dateButton);
  fireEvent.click(await screen.findByRole("button", { name: guestTime }));
  fireEvent.click(screen.getByRole("button", { name: "Продолжить" }));

  expect(await screen.findByLabelText(/^Ваше имя/)).toHaveProperty("value", "Анна Иванова");
  expect(screen.getByLabelText(/^Email/)).toHaveProperty("value", "anna@example.com");
});
