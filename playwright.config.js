// Configuration des tests UI (Playwright).
// L'application est lancée en mode production : l'API sert aussi le frontend construit (client/dist),
// tout est donc sur http://localhost:4001. Avant de lancer les tests en local : npm run build.
const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
  testDir: 'tests/ui',
  timeout: 30000,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['allure-playwright', { resultsDir: 'allure-results' }]],
  use: {
    baseURL: 'http://localhost:4001',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm start',
    url: 'http://localhost:4001/health',
    env: { NODE_ENV: 'production' },
    reuseExistingServer: !process.env.CI,
    timeout: 60000
  }
});
