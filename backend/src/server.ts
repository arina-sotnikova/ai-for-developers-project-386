import buildApp from "./app.ts";

const start = async (): Promise<void> => {
  const app = buildApp({ logger: true });

  try {
    const address = await app.listen({ port: 3000 });
    app.log.info(`Server listening at ${address}`);
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
};

void start();
