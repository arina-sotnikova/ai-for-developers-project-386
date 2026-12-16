FROM node:26-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run build --workspace=frontend

FROM node:26-alpine AS runtime

WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
RUN npm ci --omit=dev --workspace=backend --no-audit --no-fund

COPY --from=build /app/backend/src ./backend/src
COPY --from=build /app/generated ./generated
COPY --from=build /app/frontend/dist ./frontend/dist

ENV PORT=3000
EXPOSE 3000

CMD ["npm", "run", "start", "--workspace=backend"]
