FROM mcr.microsoft.com/playwright:v1.48.0-jammy
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
RUN npx playwright install chromium
COPY . .
ENV PORT=7860
EXPOSE 7860
CMD ["node", "server.js"]
