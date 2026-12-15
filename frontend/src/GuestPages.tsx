import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Alert, Button, Container, Text, TextInput, Title } from "@mantine/core";
import { Link, useLocation, useNavigate } from "react-router";
import { createBooking } from "./api/bookings.ts";
import { listMeetingTypes } from "./api/meeting-types.ts";
import { listSlots } from "./api/slots.ts";
import type { Booking, MeetingType, TimeSlot } from "./api/generated/types.gen.ts";
import {
  formatBookingDate,
  formatGuestDate,
  formatGuestTime,
  getBookingDates,
  isWorkingDay,
} from "./booking-calendar.ts";
import { useGuardedLoad } from "./use-guarded-load.ts";

export function HomePage() {
  return (
    <main className="page">
      <Container>
        <div className="home-layout">
          <section className="introduction">
            <Title order={1}>Быстрая запись на звонок</Title>
            <Title order={2}>Calendar</Title>
            <Text>Выберите тип встречи и время, укажите имя и email — и запишитесь на звонок.</Text>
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

export function BookingPage() {
  const [selectedMeetingTypeId, setSelectedMeetingTypeId] = useState(() =>
    sessionStorage.getItem("booking.meetingTypeId"),
  );
  const [selectedDate, setSelectedDate] = useState<string>();
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot>();
  const [availabilityFailed, setAvailabilityFailed] = useState(false);
  const [rechecking, setRechecking] = useState(false);
  const [slotDisappeared, setSlotDisappeared] = useState(false);
  const navigate = useNavigate();
  const bookingDates = useMemo(() => getBookingDates(), []);

  const loadMeetingTypes = useCallback(async () => {
    const result = await listMeetingTypes();
    return result.data;
  }, []);
  const meetingTypeLoad = useGuardedLoad(loadMeetingTypes);
  const meetingTypes = meetingTypeLoad.data;
  const loadFailed = meetingTypeLoad.failed;
  const activeMeetingTypeId =
    meetingTypes &&
    selectedMeetingTypeId &&
    !meetingTypes.some((meetingType) => meetingType.id === selectedMeetingTypeId)
      ? null
      : selectedMeetingTypeId;

  const loadAvailability = useCallback(async () => {
    if (!activeMeetingTypeId) return undefined;
    const results = await Promise.all(
      bookingDates.map(async (date) => {
        const result = await listSlots(activeMeetingTypeId, date);
        return { date, result };
      }),
    );
    if (results.some(({ result }) => result.error || !result.data)) return undefined;

    return Object.fromEntries(
      results.map(({ date, result }) => [date, result.data ?? []]),
    ) as Record<string, TimeSlot[]>;
  }, [activeMeetingTypeId, bookingDates]);
  const availabilityLoad = useGuardedLoad(loadAvailability, Boolean(activeMeetingTypeId));
  const slotsByDate = availabilityLoad.data ?? {};
  const availabilityLoading = availabilityLoad.loading;

  useEffect(() => {
    if (meetingTypes && activeMeetingTypeId === null && selectedMeetingTypeId) {
      sessionStorage.removeItem("booking.meetingTypeId");
    }
  }, [activeMeetingTypeId, meetingTypes, selectedMeetingTypeId]);

  function selectMeetingType(meetingTypeId: string) {
    if (meetingTypeId === selectedMeetingTypeId) return;
    sessionStorage.setItem("booking.meetingTypeId", meetingTypeId);
    setSelectedMeetingTypeId(meetingTypeId);
    setAvailabilityFailed(false);
    availabilityLoad.setData(undefined);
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
    if (!activeMeetingTypeId || !selectedDate || !selectedSlot) return;

    setRechecking(true);
    setSlotDisappeared(false);
    try {
      const result = await listSlots(activeMeetingTypeId, selectedDate);
      const stillAvailable = result.data?.some((slot) => slot.startsAt === selectedSlot.startsAt);

      if (result.error || !result.data) {
        setAvailabilityFailed(true);
        return;
      }

      if (!stillAvailable) {
        availabilityLoad.setData({
          ...slotsByDate,
          [selectedDate]: result.data,
        });
        setSelectedSlot(undefined);
        setSlotDisappeared(true);
        return;
      }

      const meetingType = meetingTypes?.find((item) => item.id === activeMeetingTypeId);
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
        {activeMeetingTypeId && meetingTypes?.some((item) => item.id === activeMeetingTypeId) && (
          <section aria-labelledby="booking-calendar-heading">
            <Title id="booking-calendar-heading" order={2}>
              Выберите день
            </Title>
            {(availabilityFailed || availabilityLoad.failed) && (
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
            {selectedSlot && <Text>Выбранное время: {formatGuestTime(selectedSlot.startsAt)}</Text>}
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
            !activeMeetingTypeId ||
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

export function GuestDetailsPage() {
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

export function BookingConfirmationPage() {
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
