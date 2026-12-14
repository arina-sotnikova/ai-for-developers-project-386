import { Button, Container, Text, Title } from "@mantine/core";
import { Link, Route, Routes } from "react-router";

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
  return (
    <main className="page">
      <Container>
        <Text>Запись на звонок появится позже.</Text>
      </Container>
    </main>
  );
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/booking" element={<BookingPage />} />
    </Routes>
  );
}

export default App;
