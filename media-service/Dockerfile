FROM node:20-bookworm

WORKDIR /app

# mediasoup needs Python and build tools
RUN apt-get update && apt-get install -y \
    python3 \
    python3-pip \
    build-essential \
    ffmpeg \
    curl \
    && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm install --only=production

COPY . .

EXPOSE 8003

CMD ["node", "src/index.js"]
