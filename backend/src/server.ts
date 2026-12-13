import buildApp from './app.ts'

const start = async (): Promise<void> => {
  const app = buildApp()

  try {
    await app.listen({ port: 3000 })
  } catch (error) {
    app.log.error(error)
    process.exit(1)
  }
}

void start()
