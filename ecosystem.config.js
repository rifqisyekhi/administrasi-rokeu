// Konfigurasi PM2 untuk web Administrasi Rokeu.
// Jalankan dengan: pm2 start ecosystem.config.js && pm2 save
module.exports = {
  apps: [
    {
      name: "spby-rokeu",
      script: "server.js",
      cwd: __dirname,
      exec_mode: "fork",
      instances: 1,

      autorestart: true,
      restart_delay: 3000,
      // server.js menunggu permintaan PDF yang sedang berjalan (maks 10 detik).
      kill_timeout: 12000,
      // Rem darurat crash-loop.
      min_uptime: "30s",
      max_restarts: 10,
      max_memory_restart: "512M",

      time: true,
      merge_logs: true,

      env: {
        NODE_ENV: "production",
        TZ: "Asia/Jakarta",
      },
    },
  ],
};
