FROM node:20-bookworm-slim

WORKDIR /app

# yt-dlp ba'zi videolarni birlashtirishda ffmpeg talab qiladi.
RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg python3-pip ca-certificates \
  && pip3 install --no-cache-dir --break-system-packages yt-dlp \
  && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

ENV NODE_ENV=production

CMD ["npm", "run", "start"]
