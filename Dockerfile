
FROM node:22-alpine AS dependencies

WORKDIR /app

RUN apk add --no-cache python3 make g++

COPY package.json package-lock.json ./

RUN npm ci --omit=dev


FROM node:22-alpine

WORKDIR /app

RUN apk add --no-cache libstdc++

ENV NODE_ENV=production
ENV PORT=3000

COPY --from=dependencies /app/node_modules ./node_modules

COPY --chown=node:node package.json package-lock.json ./
COPY --chown=node:node src ./src
COPY --chown=node:node public ./public
COPY --chown=node:node mcp-server ./mcp-server

USER node

EXPOSE 3000

CMD ["npm", "start"]
