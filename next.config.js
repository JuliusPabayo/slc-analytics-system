/** @type {import('next').NextConfig} */
// the demo (npm run dev:demo) uses its own build folder so it can run beside the normal app
module.exports = { distDir: process.env.NEXT_DIST_DIR || ".next", experimental: { serverComponentsExternalPackages: ["pg", "xlsx", "bcryptjs"] } };
