// PM2 ecosystem config untuk production di Ubuntu lokal
// Jalankan: pm2 start ecosystem.config.cjs
// Monitor: pm2 monit
// Stop:    pm2 stop all
// Logs:    pm2 logs

require("dotenv").config();

module.exports = {
  apps: [
    {
      name: "bukuini-api",
      script: "node",
      args: "--enable-source-maps artifacts/api-server/dist/index.mjs",
      cwd: __dirname,
      env: {
        NODE_ENV: "production",
        PORT: process.env.API_PORT || "8080",
        DATABASE_URL: process.env.DATABASE_URL,
        CLERK_SECRET_KEY: process.env.CLERK_SECRET_KEY,
        CLERK_PUBLISHABLE_KEY: process.env.CLERK_PUBLISHABLE_KEY,
      },
      watch: false,
      autorestart: true,
      max_restarts: 10,
      restart_delay: 3000,
      error_file: "logs/api-error.log",
      out_file: "logs/api-out.log",
    },
    {
      name: "bukuini-frontend",
      script: "pnpm",
      args: "--filter @workspace/bukuini run dev",
      cwd: __dirname,
      env: {
        PORT: process.env.FRONTEND_PORT || "3000",
        BASE_PATH: process.env.BASE_PATH || "/",
        VITE_CLERK_PUBLISHABLE_KEY: process.env.VITE_CLERK_PUBLISHABLE_KEY,
      },
      watch: false,
      autorestart: true,
      max_restarts: 10,
      restart_delay: 3000,
      error_file: "logs/frontend-error.log",
      out_file: "logs/frontend-out.log",
    },
  ],
};
