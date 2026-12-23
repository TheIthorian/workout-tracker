import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react-swc';
import path from 'path';
import { VitePWA } from 'vite-plugin-pwa';
import type { Plugin } from 'vite';
import { APP_NAME } from './src/constants';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), '');
    const apiProxyTarget = env.VITE_API_PROXY_TARGET || env.VITE_API_BASE_URL || 'http://127.0.0.1:3000';
    const siteOrigin = (env.VITE_SITE_URL || '').replace(/\/+$/, '');

    return {
        server: {
            host: '::',
            port: 8080,
            // Same-origin /api in dev — avoids cross-port CORS and HTTPS redirects to the API.
            proxy: {
                '/api': {
                    target: apiProxyTarget,
                    changeOrigin: true,
                },
            },
        },
        build: {
            // Vite's default ('modules') still targets Safari 14, which costs downlevelling and
            // shipped polyfills for syntax every browser we support has had for years — Lighthouse
            // flagged 8 KiB of them. es2022 is baseline-available across current browsers.
            target: 'es2022',

            // Emitted alongside the bundle but not referenced by it, so stack traces from
            // production can be symbolicated without serving maps to visitors. Lighthouse's
            // valid-source-maps audit was failing outright.
            sourcemap: 'hidden',

            rollupOptions: {
                output: {
                    // Dependencies change far less often than app code, so keeping them in their
                    // own chunks means a UI deploy doesn't invalidate them in the browser cache.
                    manualChunks: {
                        react: ['react', 'react-dom', 'react-router-dom'],
                        query: ['@tanstack/react-query'],
                        motion: ['framer-motion'],
                        analytics: ['posthog-js', '@posthog/react'],
                        http: ['axios'],
                    },
                },
            },
        },
        test: {
            // Accessible-role queries are slow in jsdom, and CI runs every package's suite at once.
            testTimeout: 30_000,
        },
        plugins: [react(), siteOriginHtmlPlugin({ siteOrigin }), installableApp()],
        resolve: {
            alias: {
                '@': path.resolve(__dirname, './src'),
                '@app/domain': path.resolve(__dirname, '../../packages/domain/src/index.ts'),
                '@app/api-client/retry': path.resolve(__dirname, '../../packages/api-client/src/retry.ts'),
            },
        },
    };
});

/**
 * Resolves the `%SITE_ORIGIN%` placeholder the link/preview meta tags in index.html are written
 * against. Crawlers resolve relative URLs inconsistently, so a deployment that wants a link
 * preview sets VITE_SITE_URL to its public origin; unset, the tags fall back to same-origin paths.
 */
function siteOriginHtmlPlugin({ siteOrigin }: { siteOrigin: string }): Plugin {
    return {
        name: 'forma-site-origin-html',
        transformIndexHtml: {
            order: 'pre',
            handler(html: string): string {
                return html.replaceAll('%SITE_ORIGIN%', siteOrigin);
            },
        },
    };
}

/**
 * The web app manifest that makes the app installable, and a service worker holding the app shell
 * only. API responses are deliberately not cached: a stale workout is worse than a clear "can't
 * reach the server". `src/lib/service-worker.ts` registers the worker.
 */
function installableApp(): ReturnType<typeof VitePWA> {
    // The light `theme-color` in index.html; a manifest has no dark variant.
    const pageBackground = '#dce7f0';

    return VitePWA({
        injectRegister: false,
        registerType: 'prompt',
        manifest: {
            id: '/',
            name: APP_NAME,
            short_name: APP_NAME,
            description: 'See what to train next, log each set, and track the muscles you’ve trained.',
            start_url: '/',
            scope: '/',
            display: 'standalone',
            orientation: 'portrait',
            background_color: pageBackground,
            theme_color: pageBackground,
            icons: [
                { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
                { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
                { src: '/pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            ],
        },
        workbox: {
            globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
            globIgnores: ['og-preview.png'],
            navigateFallback: '/index.html',
            // Full-page navigations the API answers itself, such as the OAuth authorize redirect.
            navigateFallbackDenylist: [/^\/api\//, /^\/\.well-known\//],
            cleanupOutdatedCaches: true,
        },
    });
}
