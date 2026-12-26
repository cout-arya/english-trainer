import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { setTimeout as wait } from "node:timers/promises";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { afterAll, beforeAll, expect, it } from "vitest";

let azure: Server;
beforeAll(async () => {
  azure = createServer((_, response) => {
    response.write("first part, ");
    setTimeout(() => response.end("last part"), 150);
  });
  await new Promise<void>((ready) => azure.listen(0, "127.0.0.1", ready));
  Object.assign(process.env, {
    AZURE_SPEECH_KEY: "a", AZURE_SPEECH_REGION: "b", AZURE_VOICE_URL: `http://127.0.0.1:${(azure.address() as AddressInfo).port}`,
  });
});
afterAll(() => void azure.close());

it("keeps a voice that waits to be played while memory is cleaned", async () => {
  const { speak } = await import("@/lib/speech/voice");
  setFlagsFromString("--expose_gc");
  const cleanMemory = runInNewContext("gc") as () => void;
  for (let i = 0; i < 5; i++) {
    const voice = await speak("Hello");
    await wait(20);
    cleanMemory();
    await wait(20);
    expect(await new Response(voice).text()).toBe("first part, last part");
  }
});
