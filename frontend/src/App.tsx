import {
  Badge,
  Button,
  Container,
  Group,
  MantineProvider,
  Paper,
  Stack,
  Text,
  Title,
} from '@mantine/core'

function App() {
  return (
    <MantineProvider>
      <main className="page">
        <Container size="sm">
          <Stack gap="xl">
            <Stack gap="sm">
              <Badge w="fit-content" variant="light">
                Бесплатно
              </Badge>
              <Title order={1}>Запись на звонок</Title>
              <Text c="dimmed">
                Оставьте время для короткой ознакомительной беседы.
              </Text>
            </Stack>

            <Paper withBorder p="xl" radius="md" shadow="sm">
              <Stack gap="md">
                <Text fw={500}>Выберите удобное время</Text>
                <Group>
                  <Button>Выбрать время</Button>
                  <Button variant="light">Подробнее</Button>
                </Group>
              </Stack>
            </Paper>
          </Stack>
        </Container>
      </main>
    </MantineProvider>
  )
}

export default App
