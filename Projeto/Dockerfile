# Reproducible CI/build environment for the Expo (React Native) app.
# Not meant to run the mobile app itself (there's no device/simulator in a
# container) — it's used to install deps and run lint/typecheck/test/build
# the same way locally and in CI.
FROM node:22-bookworm-slim

WORKDIR /app

RUN npm install -g npm@11.6.2

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

CMD ["npm", "run", "verify"]
