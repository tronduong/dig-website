import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindv4 from '@tailwindcss/vite';
import path from 'path';
import fs from 'fs';
import { loadEnv } from 'vite';
import { parse as parseDotenv } from 'dotenv';
import { sitemapFilter } from './integrations/internalPages.mjs';
import { services } from './src/data/services.ts';
import {
  LISTINGS_SITEMAP_PATH,
  servicePageUrls,
  sitemapSerialize,
} from './src/lib/sitemap.ts';

const env = loadEnv('', '.', '');
const dotenvPath = path.resolve(process.cwd(), '.env');
const dotenvEnv =
  fs.existsSync(dotenvPath) ? parseDotenv(fs.readFileSync(dotenvPath, 'utf-8')) : {};

const pickEnv = (name) => process.env[name] || env[name] || dotenvEnv[name] || '';

const isAstroDev = process.argv.includes('dev');
const siteUrl =
  pickEnv('PUBLIC_SITE_URL') ||
  (isAstroDev ? 'http://localhost:3000' : 'https://duonginvestmentgroup.com');

export default defineConfig({
  site: siteUrl,
  output: 'static',
  compressHTML: true,
  adapter: vercel({ maxDuration: 60 }),
  integrations: [
    react(),
    sitemap({
      filter: sitemapFilter,
      serialize: sitemapSerialize,
      customPages: servicePageUrls(siteUrl, services.map((service) => service.slug)),
      customSitemaps: [new URL(LISTINGS_SITEMAP_PATH, siteUrl).href],
    }),
  ],
  server: {
    port: 3000,
    host: '0.0.0.0',
    hmr: process.env.DISABLE_HMR !== 'true',
  },
  vite: {
    plugins: [tailwindv4()],
    optimizeDeps: {
      include: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
    },
    resolve: {
      alias: {
        '@': path.resolve(process.cwd(), '.'),
      },
    },
  },
});
