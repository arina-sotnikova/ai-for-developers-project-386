import { Container, MantineProvider, Title } from "@mantine/core";

function App() {
  return (
    <MantineProvider>
      <main className="page">
        <Container>
          <Title order={1}>Запись на звонок</Title>
        </Container>
      </main>
    </MantineProvider>
  );
}

export default App;
