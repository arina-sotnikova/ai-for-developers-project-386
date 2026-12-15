import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Alert, Button, Container, Text, Textarea, TextInput, Title } from "@mantine/core";
import { Link, Route, Routes, useLocation, useNavigate } from "react-router";
import { createBooking } from "./api/bookings.ts";
import { createMeetingType, listMeetingTypes } from "./api/meeting-types.ts";
import { listOwnerMeetings } from "./api/owner-meetings.ts";
import { listSlots } from "./api/slots.ts";
import type { Booking, MeetingType, TimeSlot } from "./api/generated/types.gen.ts";
import {
  formatBookingDate,
  formatGuestDate,
  formatGuestTime,
  formatOwnerDate,
  formatOwnerTime,
  getBookingDates,
  isWorkingDay,
} from "./booking-calendar.ts";

function HomePage() {
  return (
    <main className="page">
      <Container>
        <div className="home-layout">
          <section className="introduction">
            <Title order={1}>Быстрая запись на звонок</Title>
            <Title order={2}>Calendar</Title>
            <Text>
              Один экран, понятные слоты, быстрая бронь. Выберите время и запишитесь на звонок без
              лишних шагов
            </Text>
            <Button component={Link} to="/booking" color="orange">
              Записаться
            </Button>
          </section>
          <aside className="booking-information">
            <Title order={2}>Что доступно прямо сейчас</Title>
            <ul>
              <li>Слоты с 09:00 до 18:00 по длительности выбранного типа встречи</li>
              <li>Проверка конфликта при бронировании</li>
              <li>Просмотр предстоящих событий в отдельном разделе</li>
            </ul>
          </aside>
        </div>
      </Container>
    </main>
  );
}

function BookingPage() {
  const [meetingTypes, setMeetingTypes] = useState<MeetingType[]>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [selectedMeetingTypeId, setSelectedMeetingTypeId] = useState(() =>
    sessionStorage.getItem("booking.meetingTypeId"),
  );
  const [slotsByDate, setSlotsByDate] = useState<Record<string, TimeSlot[]>>({});
  const [selectedDate, setSelectedDate] = useState<string>();
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot>();
  const [availabilityFailed, setAvailabilityFailed] = useState(false);
  const [availabilityLoading, setAvailabilityLoading] = useState(() =>
    Boolean(sessionStorage.getItem("booking.meetingTypeId")),
  );
  const [rechecking, setRechecking] = useState(false);
  const [slotDisappeared, setSlotDisappeared] = useState(false);
  const navigate = useNavigate();
  const bookingDates = useMemo(() => getBookingDates(), []);

  useEffect(() => {
    let active = true;

    void listMeetingTypes()
      .then((result) => {
        if (!active) return;
        if (!result.data) {
          setLoadFailed(true);
          return;
        }

        setMeetingTypes(result.data);
        const savedMeetingTypeId = sessionStorage.getItem("booking.meetingTypeId");
        if (
          savedMeetingTypeId &&
          !result.data.some((meetingType) => meetingType.id === savedMeetingTypeId)
        ) {
          sessionStorage.removeItem("booking.meetingTypeId");
          setSelectedMeetingTypeId(null);
          setAvailabilityLoading(false);
          setSlotsByDate({});
        }
      })
      .catch(() => {
        if (active) setLoadFailed(true);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedMeetingTypeId) return;

    let active = true;

    void Promise.all(
      bookingDates.map(async (date) => {
        const result = await listSlots(selectedMeetingTypeId, date);
        return { date, result };
      }),
    )
      .then((results) => {
        if (!active) return;
        if (results.some(({ result }) => result.error || !result.data)) {
          setAvailabilityFailed(true);
          setSlotsByDate({});
          return;
        }

        setSlotsByDate(
          Object.fromEntries(
            results.map(({ date, result }) => [date, result.data ?? []]),
          ) as Record<string, TimeSlot[]>,
        );
      })
      .catch(() => {
        if (active) setAvailabilityFailed(true);
      })
      .finally(() => {
        if (active) setAvailabilityLoading(false);
      });

    return () => {
      active = false;
    };
  }, [bookingDates, selectedMeetingTypeId]);

  function selectMeetingType(meetingTypeId: string) {
    if (meetingTypeId === selectedMeetingTypeId) return;
    sessionStorage.setItem("booking.meetingTypeId", meetingTypeId);
    setSelectedMeetingTypeId(meetingTypeId);
    setAvailabilityLoading(true);
    setAvailabilityFailed(false);
    setSlotsByDate({});
    setSelectedDate(undefined);
    setSelectedSlot(undefined);
    setSlotDisappeared(false);
  }

  function selectDate(date: string) {
    setSelectedDate(date);
    setSelectedSlot(undefined);
    setSlotDisappeared(false);
  }

  async function continueToGuestDetails() {
    if (!selectedMeetingTypeId || !selectedDate || !selectedSlot) return;

    setRechecking(true);
    setSlotDisappeared(false);
    try {
      const result = await listSlots(selectedMeetingTypeId, selectedDate);
      const stillAvailable = result.data?.some((slot) => slot.startsAt === selectedSlot.startsAt);

      if (result.error || !result.data) {
        setAvailabilityFailed(true);
        return;
      }

      if (!stillAvailable) {
        setSlotsByDate((currentSlots) => ({ ...currentSlots, [selectedDate]: result.data }));
        setSelectedSlot(undefined);
        setSlotDisappeared(true);
        return;
      }

      const meetingType = meetingTypes?.find((item) => item.id === selectedMeetingTypeId);
      if (!meetingType) return;
      navigate("/booking/guest-details", {
        state: { meetingType, slot: selectedSlot, date: selectedDate },
      });
    } catch {
      setAvailabilityFailed(true);
    } finally {
      setRechecking(false);
    }
  }

  return (
    <main className="page">
      <Container>
        <Title order={1}>Выберите тип встречи</Title>
        {loadFailed && <Text role="alert">Не удалось загрузить типы встречи.</Text>}
        {meetingTypes?.length === 0 && <Text>Пока нет доступных типов встречи.</Text>}
        {meetingTypes && meetingTypes.length > 0 && (
          <ul className="meeting-type-list">
            {meetingTypes.map((meetingType) => (
              <li key={meetingType.id}>
                <button
                  type="button"
                  className="meeting-type-option"
                  aria-pressed={selectedMeetingTypeId === meetingType.id}
                  disabled={rechecking}
                  onClick={() => selectMeetingType(meetingType.id)}
                >
                  <Title order={2}>{meetingType.name}</Title>
                  <Text>{meetingType.description}</Text>
                  <Text>{meetingType.durationMinutes} минут</Text>
                </button>
              </li>
            ))}
          </ul>
        )}
        {selectedMeetingTypeId &&
          meetingTypes?.some((item) => item.id === selectedMeetingTypeId) && (
            <section aria-labelledby="booking-calendar-heading">
              <Title id="booking-calendar-heading" order={2}>
                Выберите день
              </Title>
              {availabilityFailed && (
                <Text role="alert">Не удалось загрузить свободные слоты.</Text>
              )}
              <div className="booking-calendar">
                {bookingDates.map((date) => {
                  const slots = slotsByDate[date] ?? [];
                  const unavailable = !isWorkingDay(date) || slots.length === 0;

                  return (
                    <Button
                      key={date}
                      type="button"
                      variant={selectedDate === date ? "filled" : "default"}
                      aria-pressed={selectedDate === date}
                      disabled={availabilityLoading || rechecking || unavailable}
                      onClick={() => selectDate(date)}
                    >
                      {formatBookingDate(date)}
                    </Button>
                  );
                })}
              </div>
              {selectedDate && (
                <section aria-label="Свободные слоты выбранного дня">
                  <Text role="status">Свободно: {slotsByDate[selectedDate]?.length ?? 0}</Text>
                  <Text>
                    Выбранная дата:{" "}
                    {selectedSlot
                      ? formatGuestDate(selectedSlot.startsAt)
                      : formatBookingDate(selectedDate)}
                  </Text>
                  <div className="booking-slots">
                    {(slotsByDate[selectedDate] ?? []).map((slot) => (
                      <Button
                        key={slot.startsAt}
                        type="button"
                        variant={selectedSlot?.startsAt === slot.startsAt ? "filled" : "default"}
                        aria-pressed={selectedSlot?.startsAt === slot.startsAt}
                        disabled={rechecking}
                        onClick={() => {
                          setSelectedSlot(slot);
                          setSlotDisappeared(false);
                        }}
                      >
                        {formatGuestTime(slot.startsAt)}
                      </Button>
                    ))}
                  </div>
                </section>
              )}
              {selectedSlot && (
                <Text>Выбранное время: {formatGuestTime(selectedSlot.startsAt)}</Text>
              )}
              {slotDisappeared && (
                <Text role="alert">Это время уже занято. Выберите другой слот.</Text>
              )}
            </section>
          )}
        <Button
          type="button"
          disabled={
            availabilityLoading ||
            rechecking ||
            !selectedMeetingTypeId ||
            !selectedDate ||
            !selectedSlot ||
            !slotsByDate[selectedDate]?.some((slot) => slot.startsAt === selectedSlot.startsAt)
          }
          onClick={() => void continueToGuestDetails()}
        >
          Продолжить
        </Button>
      </Container>
    </main>
  );
}

type GuestDetailsState = {
  meetingType: MeetingType;
  slot: TimeSlot;
  date: string;
};

function isGuestDetailsState(value: unknown): value is GuestDetailsState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<GuestDetailsState>;
  return Boolean(state.meetingType?.id && state.slot?.startsAt && state.slot?.endsAt && state.date);
}

function GuestDetailsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const selection = isGuestDetailsState(location.state) ? location.state : undefined;
  const [name, setName] = useState(() => sessionStorage.getItem("booking.guestName") ?? "");
  const [email, setEmail] = useState(() => sessionStorage.getItem("booking.guestEmail") ?? "");
  const [nameTouched, setNameTouched] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState("");

  useEffect(() => {
    if (
      !selection ||
      sessionStorage.getItem("booking.meetingTypeId") !== selection.meetingType.id
    ) {
      navigate("/booking", { replace: true });
    }
  }, [navigate, selection]);

  if (!selection) return null;
  const bookingSelection = selection;

  const validName = name.trim().length > 0;
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const nameError = !validName && (nameTouched || submitAttempted) ? "Введите имя." : "";
  const emailError =
    !email.trim() && (emailTouched || submitAttempted)
      ? "Введите email."
      : email.trim() && !validEmail && (emailTouched || submitAttempted)
        ? "Введите корректный email."
        : "";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitAttempted(true);
    setSubmissionError("");
    if (!validName || !validEmail || submitting) return;

    setSubmitting(true);
    try {
      const result = await createBooking({
        meetingTypeId: bookingSelection.meetingType.id,
        startsAt: bookingSelection.slot.startsAt,
        guest: { name: name.trim(), email: email.trim() },
      });

      if (result.error || !result.data) {
        const code = result.error && "error" in result.error ? result.error.error.code : undefined;
        setSubmissionError(
          code === "BOOKING_CONFLICT"
            ? "Это время уже занято. Выберите другой слот."
            : code === "VALIDATION_ERROR"
              ? "Выбранное время больше недоступно. Вернитесь назад и выберите другой слот."
              : "Не удалось создать Запись. Попробуйте ещё раз.",
        );
        return;
      }

      navigate("/booking/confirmation", {
        state: { booking: result.data, meetingType: bookingSelection.meetingType },
      });
    } catch {
      setSubmissionError("Не удалось создать Запись. Попробуйте ещё раз.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="page">
      <Container>
        <Title order={1}>Ваши данные</Title>
        {submissionError && (
          <Alert color="red" role="alert">
            {submissionError}
          </Alert>
        )}
        <form className="meeting-type-form" onSubmit={handleSubmit}>
          <TextInput
            label="Ваше имя"
            required
            value={name}
            error={nameError}
            onBlur={() => setNameTouched(true)}
            onInvalid={() => setSubmitAttempted(true)}
            onChange={(event) => {
              const value = event.currentTarget.value;
              setName(value);
              sessionStorage.setItem("booking.guestName", value);
            }}
          />
          <TextInput
            label="Email"
            type="email"
            required
            value={email}
            error={emailError}
            onBlur={() => setEmailTouched(true)}
            onInvalid={() => setSubmitAttempted(true)}
            onChange={(event) => {
              const value = event.currentTarget.value;
              setEmail(value);
              sessionStorage.setItem("booking.guestEmail", value);
            }}
          />
          <Button type="submit" disabled={!validName || !validEmail || submitting}>
            Записаться
          </Button>
          <Button component={Link} to="/booking" variant="default">
            Назад
          </Button>
        </form>
      </Container>
    </main>
  );
}

type BookingConfirmationState = {
  booking: Booking;
  meetingType: MeetingType;
};

function isBookingConfirmationState(value: unknown): value is BookingConfirmationState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<BookingConfirmationState>;
  return Boolean(state.booking?.id && state.booking?.guest && state.meetingType?.name);
}

function BookingConfirmationPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const confirmation = isBookingConfirmationState(location.state) ? location.state : undefined;

  useEffect(() => {
    if (!confirmation) navigate("/booking", { replace: true });
  }, [confirmation, navigate]);

  if (!confirmation) return null;

  return (
    <main className="page">
      <Container>
        <Title order={1}>Запись подтверждена</Title>
        <dl>
          <dt>Тип встречи</dt>
          <dd>{confirmation.meetingType.name}</dd>
          <dt>Дата</dt>
          <dd>{formatGuestDate(confirmation.booking.startsAt)}</dd>
          <dt>Время</dt>
          <dd>{formatGuestTime(confirmation.booking.startsAt)}</dd>
          <dt>Имя</dt>
          <dd>{confirmation.booking.guest.name}</dd>
          <dt>Email</dt>
          <dd>{confirmation.booking.guest.email}</dd>
        </dl>
      </Container>
    </main>
  );
}

function OwnerMeetingTypesPage() {
  const [meetingTypes, setMeetingTypes] = useState<MeetingType[]>();
  const [loadFailed, setLoadFailed] = useState(false);
  const location = useLocation();

  useEffect(() => {
    let active = true;

    void listMeetingTypes()
      .then((result) => {
        if (!active) return;
        if (result.data) {
          setMeetingTypes(result.data);
        } else {
          setLoadFailed(true);
        }
      })
      .catch(() => {
        if (active) setLoadFailed(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const created = (location.state as { created?: boolean } | null)?.created === true;

  return (
    <main className="page">
      <Container>
        <Title order={1}>Типы встречи</Title>
        {created && <Text role="status">Тип встречи создан.</Text>}
        <Button component={Link} to="/owner/meeting-types/new">
          Создать тип встречи
        </Button>
        {loadFailed && <Text role="alert">Не удалось загрузить типы встречи.</Text>}
        {meetingTypes?.length === 0 && <Text>Типов встречи пока нет.</Text>}
        {meetingTypes && meetingTypes.length > 0 && (
          <ul className="meeting-type-list">
            {meetingTypes.map((meetingType) => (
              <li key={meetingType.id}>
                <Title order={2}>{meetingType.name}</Title>
                <Text>Описание</Text>
                <Text>{meetingType.description}</Text>
                <Text>Длительность</Text>
                <Text>{meetingType.durationMinutes} минут</Text>
              </li>
            ))}
          </ul>
        )}
      </Container>
    </main>
  );
}

function OwnerMeetingsPage() {
  const [bookings, setBookings] = useState<Booking[]>();
  const [meetingTypes, setMeetingTypes] = useState<MeetingType[]>();
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    let active = true;

    void Promise.all([listOwnerMeetings(), listMeetingTypes()])
      .then(([bookingsResult, meetingTypesResult]) => {
        if (!active) return;
        if (!bookingsResult.data || !meetingTypesResult.data) {
          setLoadFailed(true);
          return;
        }

        setBookings(bookingsResult.data);
        setMeetingTypes(meetingTypesResult.data);
      })
      .catch(() => {
        if (active) setLoadFailed(true);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="page">
      <Container>
        <Title order={1}>Предстоящие встречи</Title>
        {loadFailed && <Text role="alert">Не удалось загрузить предстоящие встречи.</Text>}
        {bookings?.length === 0 && <Text>Предстоящих встреч пока нет.</Text>}
        {bookings && bookings.length > 0 && meetingTypes && (
          <ul className="meeting-type-list">
            {bookings.map((booking) => (
              <li key={booking.id}>
                <dl>
                  <dt>Тип встречи</dt>
                  <dd>
                    {meetingTypes.find((meetingType) => meetingType.id === booking.meetingTypeId)
                      ?.name ?? "Неизвестный тип встречи"}
                  </dd>
                  <dt>Дата</dt>
                  <dd>{formatOwnerDate(booking.startsAt)}</dd>
                  <dt>Время</dt>
                  <dd>{formatOwnerTime(booking.startsAt)}</dd>
                  <dt>Имя Гостя</dt>
                  <dd>{booking.guest.name}</dd>
                </dl>
              </li>
            ))}
          </ul>
        )}
      </Container>
    </main>
  );
}

function parseDuration(value: string): MeetingType["durationMinutes"] {
  switch (value) {
    case "15":
      return 15;
    case "30":
      return 30;
    case "45":
      return 45;
    case "60":
      return 60;
    default:
      return 15;
  }
}

function NewOwnerMeetingTypePage() {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [durationMinutes, setDurationMinutes] = useState<MeetingType["durationMinutes"]>(15);
  const [creationFailed, setCreationFailed] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreationFailed(false);

    try {
      const result = await createMeetingType({ name, description, durationMinutes });

      if (result.error || !result.data) {
        setCreationFailed(true);
        return;
      }

      navigate("/owner/meeting-types", { state: { created: true } });
    } catch {
      setCreationFailed(true);
    }
  }

  return (
    <main className="page">
      <Container>
        <Title order={1}>Создать тип встречи</Title>
        {creationFailed && (
          <Alert color="red" role="alert">
            Не удалось создать тип встречи. Проверьте введённые данные и попробуйте ещё раз.
          </Alert>
        )}
        <form className="meeting-type-form" onSubmit={handleSubmit}>
          <TextInput
            label="Название"
            required
            value={name}
            onChange={(event) => setName(event.currentTarget.value)}
          />
          <Textarea
            label="Описание"
            required
            value={description}
            onChange={(event) => setDescription(event.currentTarget.value)}
          />
          <label>
            Длительность
            <select
              required
              value={durationMinutes}
              onChange={(event) => setDurationMinutes(parseDuration(event.currentTarget.value))}
            >
              <option value="15">15 минут</option>
              <option value="30">30 минут</option>
              <option value="45">45 минут</option>
              <option value="60">60 минут</option>
            </select>
          </label>
          <Button type="submit">Создать тип встречи</Button>
        </form>
      </Container>
    </main>
  );
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/booking" element={<BookingPage />} />
      <Route path="/booking/guest-details" element={<GuestDetailsPage />} />
      <Route path="/booking/confirmation" element={<BookingConfirmationPage />} />
      <Route path="/owner/meetings" element={<OwnerMeetingsPage />} />
      <Route path="/owner/meeting-types" element={<OwnerMeetingTypesPage />} />
      <Route path="/owner/meeting-types/new" element={<NewOwnerMeetingTypePage />} />
    </Routes>
  );
}

export default App;
