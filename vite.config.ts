import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv } from 'vite';

// The proxy's `proxyRes` event, typed here (the project has no @types/node).
type ProxyEvents = { on(event: 'proxyRes', listener: (res: { headers: Record<string, unknown> }) => void): void };

export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, '.', '');
	return {
		plugins: [
			tailwindcss(),
			sveltekit({
				compilerOptions: {
					// Force runes mode for the project, except for libraries.
					runes: ({ filename }) =>
						filename.split(/[/\\]/).includes('node_modules') ? undefined : true
				},
				// Static SPA (ssr is off in +layout.ts): every unknown path falls back to index.html.
				// The Docker image serves build/ with nginx, which also proxies /api to the backend.
				adapter: adapter({ fallback: 'index.html' })
			})
		],
		server: {
			proxy: {
				// Dev only: forward /api to the backend so the session cookies are same-origin.
				'/api': { target: env.API_PROXY_TARGET || 'http://localhost:8100', changeOrigin: true },
				// Uploaded files: signed links point at this origin, the bucket path goes to the file store
				// (docker/nginx.conf.template does the same in production). The Host header is kept as is,
				// because it is part of the link's signature.
				[`/${env.STORAGE_BUCKET || 'pure-erp-files'}/`]: {
					target: env.STORAGE_PROXY_TARGET || 'http://localhost:3900',
					changeOrigin: false,
					configure: (proxy) =>
						(proxy as unknown as ProxyEvents).on('proxyRes', (res) => {
							// Files never run as part of the app: no type sniffing, no scripts.
							res.headers['x-content-type-options'] = 'nosniff';
							res.headers['content-security-policy'] = 'sandbox';
						})
				}
			}
		}
	};
});
