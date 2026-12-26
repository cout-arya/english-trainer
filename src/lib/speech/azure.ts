import "server-only";
import * as sdk from "microsoft-cognitiveservices-speech-sdk";
import { ServiceError } from "@/lib/service-error";
import type { AzureResult } from "./classify";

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
    throw new ServiceError(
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
async function withTimeout<T>(work: Promise<T>, limit = TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("timeout")), limit);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

function toServiceError(error: unknown): ServiceError {
  if (error instanceof ServiceError) return error;
  console.error("Azure request failed:", error);
  return new ServiceError(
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
    throw toServiceError(error);
  } finally {
    recognizer.close();
  }
}

/** A long answer can take about half its own length to check. */
const LONG_TIMEOUT_MS = 75_000;

/**
 * Scores how clearly each word of a longer answer was said, from 0 to 100.
 * Indian English is used on purpose: a normal Indian accent scores near 100, and
 * only words that are really unclear score low.
 */
export async function assessWords(
  wav: ArrayBuffer,
  text: string,
): Promise<{ word: string; score: number }[]> {
  const speech = speechConfig();
  speech.speechRecognitionLanguage = "en-IN";
  const recognizer = new sdk.SpeechRecognizer(speech, sdk.AudioConfig.fromWavFileInput(Buffer.from(wav)));
  sdk.PronunciationAssessmentConfig.fromJSON(
    JSON.stringify({ referenceText: text, gradingSystem: "HundredMark", granularity: "Word", enableMiscue: false }),
  ).applyTo(recognizer);

  const words: { word: string; score: number }[] = [];
  try {
    await withTimeout(
      new Promise<void>((resolve, reject) => {
        recognizer.recognized = (_, { result }) => {
          const json = result.properties.getProperty(sdk.PropertyId.SpeechServiceResponse_JsonResult);
          for (const { Word, PronunciationAssessment } of (JSON.parse(json || "{}") as WordResult).NBest?.[0]?.Words ?? []) {
            const score = PronunciationAssessment?.AccuracyScore;
            if (score !== undefined) words.push({ word: Word, score: Math.round(score) });
          }
        };
        recognizer.sessionStopped = () => resolve();
        recognizer.canceled = (_, event) => {
          if (event.reason !== sdk.CancellationReason.Error) return resolve();
          console.error("Azure cancelled the request:", event.errorDetails);
          reject(cancelled(event.errorCode));
        };
        recognizer.startContinuousRecognitionAsync(undefined, reject);
      }),
      LONG_TIMEOUT_MS,
    );
    return words;
  } catch (error) {
    throw toServiceError(error);
  } finally {
    recognizer.close();
  }
}

type WordResult = {
  NBest?: { Words?: { Word: string; PronunciationAssessment?: { AccuracyScore?: number } }[] }[];
};

function fromCancellation(details: sdk.CancellationDetails): ServiceError {
  console.error("Azure cancelled the request:", details.errorDetails);
  return cancelled(details.ErrorCode);
}

function cancelled(code: sdk.CancellationErrorCode): ServiceError {
  switch (code) {
    case sdk.CancellationErrorCode.AuthenticationFailure:
    case sdk.CancellationErrorCode.Forbidden:
      return new ServiceError(
        "bad_key",
        "Azure refused the key. Check that the key and region in .env.local belong to the same Speech resource.",
      );
    case sdk.CancellationErrorCode.TooManyRequests:
      return new ServiceError(
        "limit",
        "The Azure limit was reached. Wait a minute and try again.",
      );
    default:
      return new ServiceError(
        "unavailable",
        "Azure could not be reached. Check the key, the region and your internet connection.",
      );
  }
}
