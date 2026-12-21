import {defineConfig} from '@playwright/test';
const target=process.env.PLAYWRIGHT_BASE_URL||'http://127.0.0.1:5173';
export default defineConfig({testDir:'./e2e',timeout:45000,workers:1,fullyParallel:false,use:{browserName:'chromium',headless:true,baseURL:target},webServer:process.env.PLAYWRIGHT_BASE_URL?undefined:{command:'pnpm dev --host 127.0.0.1',url:target,reuseExistingServer:!process.env.CI,timeout:30000}});
