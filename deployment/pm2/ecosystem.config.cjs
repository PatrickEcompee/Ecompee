module.exports = {
  apps: [
    {
      name: "ecompee-web",
      cwd: "/var/www/ecompee/current",
      script: "node_modules/next/dist/bin/next",
      args: "start --hostname 127.0.0.1 --port 3000",
      instances: 1,
      exec_mode: "fork",
      env_production: { NODE_ENV: "production", PORT: "3000" },
      max_memory_restart: "750M",
      time: true,
    },
    {
      name: "ecompee-worker",
      cwd: "/var/www/ecompee/current",
      script: "node_modules/tsx/dist/cli.mjs",
      args: "src/workers/scheduler.ts",
      instances: 1,
      exec_mode: "fork",
      env_production: { NODE_ENV: "production", WORKER_TIMEZONE: "Europe/Dublin" },
      max_memory_restart: "300M",
      time: true,
    },
  ],
};
