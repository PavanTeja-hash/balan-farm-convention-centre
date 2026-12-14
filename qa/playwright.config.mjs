// QA configuration for Balan Farm. Lives outside ./public so nothing here is deployed.
import { defineConfig, devices } from '@playwright/test';

const CHROME_ARGS = ['--ignore-gpu-blocklist', '--use-angle=d3d11'];
const chromium = (dev) => ({ ...dev, defaultBrowserType: 'chromium', launchOptions: { args: CHROME_ARGS } });
const landscape = (dev) => ({ ...dev, viewport: { width: dev.viewport.height, height: dev.viewport.width }, isMobile: true, hasTouch: true });

// Every profile the brief asks for. `headed` is on so the GPU path is real.
const PROFILES = {
  'iphone13': devices['iPhone 13'],
  'iphone-se': devices['iPhone SE'],
  'pixel7': chromium(devices['Pixel 7']),
  'galaxy-s9': chromium(devices['Galaxy S9+']),
  'ipad-mini-p': devices['iPad Mini'],
  'ipad-mini-l': landscape(devices['iPad Mini']),
  'ipad-pro11-p': devices['iPad Pro 11'],
  'ipad-pro11-l': landscape(devices['iPad Pro 11']),
  'laptop-1366': chromium({ viewport: { width: 1366, height: 768 } }),
  'desktop-1920': chromium({ viewport: { width: 1920, height: 1080 } }),
};

const only = process.env.PROFILES ? process.env.PROFILES.split(',') : Object.keys(PROFILES);

export default defineConfig({
  testDir: './tests',
  outputDir: './artifacts/test-output',
  timeout: 180_000,
  workers: 1,
  fullyParallel: false,
  retries: 0,
  reporter: [['list']],
  webServer: {
    command: 'python -m http.server 8820 --directory ../public',
    url: 'http://localhost:8820/',
    reuseExistingServer: true,
    cwd: '.',
    timeout: 30_000,
  },
  use: {
    baseURL: 'http://localhost:8820/',
    headless: false,
    trace: 'off',
    screenshot: 'off',
    video: process.env.VIDEO ? 'on' : 'off',
    actionTimeout: 15_000,
  },
  projects: only.map((name) => ({
    name,
    use: { ...PROFILES[name], headless: false, baseURL: 'http://localhost:8820/' },
  })),
});
