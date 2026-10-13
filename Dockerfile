FROM node:22-alpine

WORKDIR /app

COPY package*.json ./

# Salin schema Prisma sebelum npm install
COPY backend/src/prisma ./backend/src/prisma

RUN npm install

COPY . .

CMD ["npm", "start"]