import { useEffect, useState, type FormEvent } from "react";
import { Alert, Button, Container, Text, Textarea, TextInput, Title } from "@mantine/core";
import { Link, Route, Routes, useLocation, useNavigate } from "react-router";
import { createMeetingType, listMeetingTypes } from "./api/meeting-types.ts";
import type { MeetingType } from "./api/generated/types.gen.ts";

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
        }
      })
      .catch(() => {
        if (active) setLoadFailed(true);
      });

    return () => {
      active = false;
    };
  }, []);

  function selectMeetingType(meetingTypeId: string) {
    sessionStorage.setItem("booking.meetingTypeId", meetingTypeId);
    setSelectedMeetingTypeId(meetingTypeId);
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
      <Route path="/owner/meeting-types" element={<OwnerMeetingTypesPage />} />
      <Route path="/owner/meeting-types/new" element={<NewOwnerMeetingTypePage />} />
    </Routes>
  );
}

export default App;
