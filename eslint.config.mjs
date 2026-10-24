import js from '@eslint/js';
import ts from 'typescript-eslint';
export default ts.config(js.configs.recommended,...ts.configs.recommended,{
 files:['**/*.ts'],
 rules:{'@typescript-eslint/no-explicit-any':'error','@typescript-eslint/no-unused-vars':['error',{argsIgnorePattern:'^_'}]},
},{ignores:['node_modules/**','dist/**','.astro/**','.tools/**','**/*.astro','src/env.d.ts']});
