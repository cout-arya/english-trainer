import "server-only";
import * as sdk from "microsoft-cognitiveservices-speech-sdk";
import type { AzureResult } from "./classify";

export class ScoringError extends Error {
  constructor(
    readonly code: "not_connected" | "bad_key" | "limit" | "unavailable",
    message: string,
  ) {
    super(message);
  }
}

export function azureConnected(): boolean {
  return Boolean(
    process.env.AZURE_SPEECH_KEY?.trim() &&
      process.env.AZURE_SPEECH_REGION?.trim(),
  );
}

const TIMEOUT_MS = 15_000;

/** A learner may pause this long inside a phrase before Azure stops listening. */
const PAUSE_MS = 1500;

function speechConfig(): sdk.SpeechConfig {
  if (!azureConnected()) {
    throw new ScoringError(
      "not_connected",
      "Azure Speech is not connected. Add the key and region to .env.local, then restart the app.",
    );
  }

  return sdk.SpeechConfig.fromSubscription(
    process.env.AZURE_SPEECH_KEY!.trim(),
    process.env.AZURE_SPEECH_REGION!.trim(),
  );
}

/** Rejects if Azure takes too long. */
async function withTimeout<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("timeout")), TIMEOUT_MS);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

function toScoringError(error: unknown): ScoringError {
  if (error instanceof ScoringError) return error;
  console.error("Azure request failed:", error);
  return new ScoringError(
    "unavailable",
    "Azure Speech did not answer. Check your internet connection and try again.",
  );
}

/**
 * Asks Azure how well the recording matches `text`, sound by sound. The result
 * is empty when no speech was found.
 */
export async function assess(wav: ArrayBuffer, text: string): Promise<AzureResult> {
  const speech = speechConfig();
  // Azure names individual sounds in IPA only for US English.
  speech.speechRecognitionLanguage = "en-US";
  speech.setProperty(
    sdk.PropertyId.Speech_SegmentationSilenceTimeoutMs,
    String(PAUSE_MS),
  );

  const audio = sdk.AudioConfig.fromWavFileInput(Buffer.from(wav));
  const recognizer = new sdk.SpeechRecognizer(speech, audio);
  sdk.PronunciationAssessmentConfig.fromJSON(
    JSON.stringify({
      referenceText: text,
      gradingSystem: "HundredMark",
      granularity: "Phoneme",
      phonemeAlphabet: "IPA",
      nBestPhonemeCount: 5,
    }),
  ).applyTo(recognizer);

  try {
    const result = await withTimeout(
      new Promise<sdk.SpeechRecognitionResult>((resolve, reject) =>
        recognizer.recognizeOnceAsync(resolve, reject),
      ),
    );

    if (result.reason === sdk.ResultReason.Canceled) {
      throw fromCancellation(sdk.CancellationDetails.fromResult(result));
    }
    if (result.reason !== sdk.ResultReason.RecognizedSpeech) return {};

    const json = result.properties.getProperty(
      sdk.PropertyId.SpeechServiceResponse_JsonResult,
    );
    return JSON.parse(json) as AzureResult;
  } catch (error) {
    throw toScoringError(error);
  } finally {
    recognizer.close();
  }
}

/** Says `text` slowly in a clear Indian English voice. Returns an MP3. */
export async function speak(text: string): Promise<ArrayBuffer> {
  const speech = speechConfig();
  // S reaches above 8 kHz, so a 16 kHz voice would dull it.
  speech.speechSynthesisOutputFormat =
    sdk.SpeechSynthesisOutputFormat.Audio24Khz96KBitRateMonoMp3;
  const synthesizer = new sdk.SpeechSynthesizer(speech, null);
  const ssml =
    '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-IN">' +
    `<voice name="en-IN-NeerjaNeural"><prosody rate="-15%">${text}</prosody></voice></speak>`;
  try {
    const result = await withTimeout(
      new Promise<sdk.SpeechSynthesisResult>((resolve, reject) =>
        synthesizer.speakSsmlAsync(ssml, resolve, reject),
      ),
    );
    if (result.reason !== sdk.ResultReason.SynthesizingAudioCompleted) {
      throw fromCancellation(sdk.CancellationDetails.fromResult(result));
    }
    return result.audioData;
  } catch (error) {
    throw toScoringError(error);
  } finally {
    synthesizer.close();
  }
}

function fromCancellation(details: sdk.CancellationDetails): ScoringError {
  console.error("Azure cancelled the request:", details.errorDetails);
  switch (details.ErrorCode) {
    case sdk.CancellationErrorCode.AuthenticationFailure:
    case sdk.CancellationErrorCode.Forbidden:
      return new ScoringError(
        "bad_key",
        "Azure refused the key. Check that the key and region in .env.local belong to the same Speech resource.",
      );
    case sdk.CancellationErrorCode.TooManyRequests:
      return new ScoringError(
        "limit",
        "The Azure limit was reached. Wait a minute and try again.",
      );
    default:
      return new ScoringError(
        "unavailable",
        "Azure could not be reached. Check the key, the region and your internet connection.",
      );
  }
}
