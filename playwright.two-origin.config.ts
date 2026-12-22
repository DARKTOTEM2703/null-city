import {defineConfig} from '@playwright/test';

const target=process.env.PLAYWRIGHT_BASE_URL||'http://127.0.0.1:4173';
export default defineConfig({
 testDir:'./e2e',
 timeout:45000,
 workers:1,
 fullyParallel:false,
 use:{browserName:'chromium',headless:true,baseURL:target},
 webServer:{command:'pnpm exec vite preview --host 127.0.0.1 --port 4173 --strictPort',url:target,reuseExistingServer:!process.env.CI,timeout:30000}
});
