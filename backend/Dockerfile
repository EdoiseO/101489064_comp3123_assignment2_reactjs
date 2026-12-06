FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY . .
RUN mkdir -p uploads logs && chown node:node uploads logs
ENV NODE_ENV=production
USER node
EXPOSE 8082
CMD ["node","server.js"]
