import path from "node:path";
import { defineConfig } from "@playwright/test";

/** Uses the installed Google Chrome with a recorded voice as the microphone. */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 3,
  use: {
    baseURL: "http://localhost:3100",
    channel: "chrome",
    permissions: ["microphone"],
    launchOptions: {
      args: [
        "--use-fake-device-for-media-stream",
        "--use-fake-ui-for-media-stream",
        `--use-file-for-fake-audio-capture=${path.resolve("e2e/ship.wav")}`,
      ],
    },
  },
  webServer: {
    command: `"${process.execPath}" e2e/serve.mjs`,
    url: "http://localhost:3101",
    timeout: 180_000,
  },
});
