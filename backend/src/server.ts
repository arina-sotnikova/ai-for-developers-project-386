import buildApp from "./app.ts";

const start = async (): Promise<void> => {
  const testNow = process.env.BOOKING_TEST_NOW;
  const app = buildApp({
    logger: true,
    ...(testNow ? { now: () => new Date(testNow) } : {}),
  });
  const port = Number(process.env.PORT ?? "3000");

  try {
    const address = await app.listen({ host: "127.0.0.1", port });
    app.log.info(`Server listening at ${address}`);
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
};

void start();
