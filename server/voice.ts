import { audioAi, formatGeminiError } from "./gemini_client.ts";

const VALID_VOICES = new Set(["Kore", "Puck", "Charon", "Fenrir", "Zephyr"]);

export async function transcribeAudioBuffer(
  buffer: Buffer,
  mimeType: string
): Promise<{ text: string }> {
  const safeMime = mimeType && mimeType.startsWith("audio/") ? mimeType.split(";")[0] : "audio/webm";
  const base64Audio = buffer.toString("base64");

  const interaction = await audioAi.interactions.create({
    model: "gemini-3.5-transcribe",
    input: [
      {
        type: "audio",
        data: base64Audio,
        mime_type: safeMime,
      },
      {
        type: "text",
        text: "Transcribe this spoken audio accurately. Output only the spoken words without timestamps or commentary.",
      },
    ],
    store: false,
  });

  return { text: (interaction.output_text ?? "").trim() };
}

export async function synthesizeSpeech(
  rawText: string,
  voiceName = "Kore"
): Promise<{ wavBase64: string; mimeType: string }> {
  const voice = VALID_VOICES.has(voiceName) ? voiceName : "Kore";
  // Strip markdown formatting symbols for cleaner natural speech output
  const cleanText = rawText
    .replace(/```[\s\S]*?```/g, " Code block omitted. ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[.*?\]\(.*?\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#*_~>|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 2800);

  if (!cleanText) {
    throw new Error("No readable text provided for speech synthesis.");
  }

  const interaction = await audioAi.interactions.create({
    model: "gemini-3.8-flash-lite-tts",
    input: [
      {
        type: "text",
        text: cleanText,
        annotations: [
          {
            type: "speech_metadata",
            style: "Clear, calm, natural conversational assistant",
          },
        ],
      },
    ],
    response_format: { type: "audio" },
    generation_config: {
      speech_config: [
        {
          language: "en-US",
          voice,
        },
      ],
    },
    store: false,
  });

  const audio = interaction.output_audio;
  if (!audio?.data) {
    throw new Error("Speech synthesis did not return audio data.");
  }

  return {
    wavBase64: audio.data,
    mimeType: audio.mime_type || "audio/wav",
  };
}

export { formatGeminiError };
