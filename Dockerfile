# syntax=docker/dockerfile:1

FROM node:20-alpine AS deps
WORKDIR /repo

# Root manifests
COPY package.json package-lock.json ./

# Workspace manifests (wichtig für npm workspaces)
COPY frontend/package.json ./frontend/package.json
COPY backend/package.json ./backend/package.json
COPY infra/package.json ./infra/package.json

RUN npm ci

FROM node:20-alpine AS builder
WORKDIR /repo

COPY --from=deps /repo/node_modules ./node_modules
COPY . .

ENV NEXT_TELEMETRY_DISABLED=1

# Build-time env für Next (NEXT_PUBLIC_* wird beim Build "eingebacken")
ARG NEXT_PUBLIC_AWS_REGION
ARG NEXT_PUBLIC_USER_POOL_ID
ARG NEXT_PUBLIC_USER_POOL_CLIENT_ID
ARG NEXT_PUBLIC_COGNITO_DOMAIN
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_REDIRECT_SIGNIN
ARG NEXT_PUBLIC_REDIRECT_SIGNOUT

ENV NEXT_PUBLIC_AWS_REGION=$NEXT_PUBLIC_AWS_REGION
ENV NEXT_PUBLIC_USER_POOL_ID=$NEXT_PUBLIC_USER_POOL_ID
ENV NEXT_PUBLIC_USER_POOL_CLIENT_ID=$NEXT_PUBLIC_USER_POOL_CLIENT_ID
ENV NEXT_PUBLIC_COGNITO_DOMAIN=$NEXT_PUBLIC_COGNITO_DOMAIN
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_REDIRECT_SIGNIN=$NEXT_PUBLIC_REDIRECT_SIGNIN
ENV NEXT_PUBLIC_REDIRECT_SIGNOUT=$NEXT_PUBLIC_REDIRECT_SIGNOUT

RUN npm -w frontend run build

FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup -S nextjs && adduser -S nextjs -G nextjs

# Standalone enthält bei Workspaces oft /frontend/... Struktur
COPY --from=builder /repo/frontend/.next/standalone ./

# Static Assets müssen in den gleichen Projektpfad wie server.js
COPY --from=builder /repo/frontend/.next/static ./frontend/.next/static
COPY --from=builder /repo/frontend/public ./frontend/public

USER nextjs
EXPOSE 3000

WORKDIR /app/frontend
CMD ["node", "server.js"]

