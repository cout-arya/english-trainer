import "server-only";
import { ServiceError } from "@/lib/service-error";
import { azureConnected } from "./azure";

const escapeXml = (text: string) =>
  text.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);

// The address changes only in tests, which use a stand-in.
const address = () =>
  process.env.AZURE_VOICE_URL ?? `https://${process.env.AZURE_SPEECH_REGION!.trim()}.tts.speech.microsoft.com`;

/** Connects ahead of time, so that the next voice does not wait for it. */
export const connectVoice = () => {
  if (azureConnected()) void fetch(address(), { method: "HEAD" }).catch(() => {});
};

/**
 * Says `text` in an Indian English voice. Returns the MP3 as a stream, so that
 * it can start playing before the whole sentence is ready.
 */
export async function speak(
  text: string,
  { voice = "en-IN-NeerjaNeural", rate = "0%" }: { voice?: string; rate?: string } = {},
): Promise<ReadableStream<Uint8Array>> {
  if (!azureConnected()) {
    throw new ServiceError(
      "not_connected",
      "Azure Speech is not connected. Add the key and region to .env.local, then restart the app.",
    );
  }
  let response: Response;
  try {
    response = await fetch(
      `${address()}/cognitiveservices/v1`,
      {
        method: "POST",
        headers: {
          "Ocp-Apim-Subscription-Key": process.env.AZURE_SPEECH_KEY!.trim(),
          "content-type": "application/ssml+xml",
          // S reaches above 8 kHz, so a 16 kHz voice would dull it.
          "X-Microsoft-OutputFormat": "audio-24khz-96kbitrate-mono-mp3",
          "user-agent": "app",
        },
        body:
          '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-IN">' +
          `<voice name="${voice}"><prosody rate="${rate}">${escapeXml(text)}</prosody></voice></speak>`,
        // Covers the whole sound, which can arrive slowly on a weak connection.
        signal: AbortSignal.timeout(45_000),
      },
    );
  } catch (error) {
    console.error("Azure voice request failed:", error);
    throw unavailable();
  }
  if (response.status === 401 || response.status === 403) {
    throw new ServiceError("bad_key", "Azure refused the key. Check the key and region in .env.local.");
  }
  if (response.status === 429) {
    throw new ServiceError("limit", "The Azure limit was reached. Wait a minute and try again.");
  }
  if (!response.ok || !response.body) {
    console.error("Azure voice answered", response.status);
    throw unavailable();
  }
  // Node cancels an unread body once its response is cleared from memory, and a
  // voice can wait a while before it is played. A pipe keeps it alive.
  return response.body.pipeThrough(new TransformStream());
}

const unavailable = () => new ServiceError("unavailable", "The voice could not be played. Try again.");
