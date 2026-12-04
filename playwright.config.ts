import {defineConfig} from '@playwright/test';
import {randomBytes} from 'node:crypto';

const local = !process.env.TEST_URL;
const baseURL = process.env.TEST_URL || 'http://127.0.0.1:4323';
if (local) process.env.VARAAHI_E2E_TOKEN ||= randomBytes(32).toString('hex');

export default defineConfig({
 testDir:'tests/e2e',fullyParallel:false,workers:1,timeout:45000,
 use:{baseURL,channel:process.env.PLAYWRIGHT_CHANNEL,trace:'retain-on-failure'},
 webServer:local?{
  command:'node scripts/dev.mjs --port 4323',url:baseURL,timeout:90000,
  env:{VARAAHI_E2E_TOKEN:process.env.VARAAHI_E2E_TOKEN!}
 }:undefined,
 globalSetup:local?'./tests/e2e/setup.ts':undefined,
 reporter:[['list'],['html',{open:'never'}]],outputDir:'test-results'
});
