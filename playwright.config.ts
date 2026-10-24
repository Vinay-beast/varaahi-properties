import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'tests/e2e',fullyParallel:false,workers:1,timeout:45000,use:{baseURL:process.env.TEST_URL||'http://127.0.0.1:4321',trace:'retain-on-failure'},reporter:[['list'],['html',{open:'never'}]],outputDir:'test-results'});
