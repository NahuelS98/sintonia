import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: 'pruebas/navegador', timeout: 120_000, workers: 1, reporter: 'list',
  use: { ...devices['Pixel 7'], baseURL: 'http://localhost:3210', launchOptions: process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {} },
  webServer: { command: 'npm run build && npm start', url: 'http://localhost:3210/api/salud', env: { PORT: '3210', BASE_DATOS: ':memoria:' }, reuseExistingServer: true, timeout: 90_000 },
});
