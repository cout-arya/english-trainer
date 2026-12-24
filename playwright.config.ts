import path from "node:path";
import { defineConfig } from "@playwright/test";

/** Uses the installed Google Chrome with a recorded voice as the microphone. */
export default defineConfig({
  testDir: "e2e",
  workers: 1,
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
    command: "npm run build && npx next start -p 3100",
    url: "http://localhost:3100",
    timeout: 180_000,
    // Placeholder values. The tests answer scoring requests themselves.
    env: { AZURE_SPEECH_KEY: "test", AZURE_SPEECH_REGION: "test" },
  },
});
