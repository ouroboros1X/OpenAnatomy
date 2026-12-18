# Self-hosting Human Atlas

Build with `npm ci --ignore-scripts` and `npm run build`, then serve the complete `dist/` directory at the root of an HTTPS origin. A loopback test can use `npx vite preview --host 127.0.0.1`. Keep the app origin stable because storage belongs to it. Serve `manifest.webmanifest` as `application/manifest+json`, `sw.js` without long-term caching, and the versioned JS/CSS and raw geometry with immutable caching. Revalidate gzip geometry because a compressor upgrade can change its bytes without changing its raw content hash. Do not set Content-Encoding for the already compressed `.bin.gz` assets. The client verifies the bytes contained in those files.

Use the security headers in `vercel.json` as the starting policy for another static host. Stage a complete release before swapping the active directory. Keep existing immutable files available for during-rollout clients. Export personal data before changing the application origin.
