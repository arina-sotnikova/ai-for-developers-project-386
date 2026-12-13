import Fastify from 'fastify'
import type { FastifyInstance } from 'fastify'

const buildApp = (): FastifyInstance => {
  const app = Fastify()

  app.get('/', async () => ({ status: 'ok' }))

  return app
}

export default buildApp
