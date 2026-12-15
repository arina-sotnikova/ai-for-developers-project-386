import { useCallback, useState, type FormEvent } from "react";
import { Alert, Button, Container, Text, Textarea, TextInput, Title } from "@mantine/core";
import { Link, useLocation, useNavigate } from "react-router";
import { createMeetingType, listMeetingTypes } from "./api/meeting-types.ts";
import { listOwnerMeetings } from "./api/owner-meetings.ts";
import type { MeetingType } from "./api/generated/types.gen.ts";
import { formatOwnerDate, formatOwnerTime } from "./booking-calendar.ts";
import { useGuardedLoad } from "./use-guarded-load.ts";

export function OwnerMeetingTypesPage() {
  const location = useLocation();
  const loadMeetingTypes = useCallback(async () => {
    const result = await listMeetingTypes();
    return result.data;
  }, []);
  const { data: meetingTypes, failed: loadFailed } = useGuardedLoad(loadMeetingTypes);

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

export function OwnerMeetingsPage() {
  const loadMeetings = useCallback(async () => {
    const [bookingsResult, meetingTypesResult] = await Promise.all([
      listOwnerMeetings(),
      listMeetingTypes(),
    ]);
    if (!bookingsResult.data || !meetingTypesResult.data) return undefined;

    return { bookings: bookingsResult.data, meetingTypes: meetingTypesResult.data };
  }, []);
  const { data, failed: loadFailed } = useGuardedLoad(loadMeetings);
  const bookings = data?.bookings;
  const meetingTypes = data?.meetingTypes;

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

export function NewOwnerMeetingTypePage() {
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
