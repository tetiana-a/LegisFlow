import { google } from '@ai-sdk/google';
import { openai } from '@ai-sdk/openai';

/**
 * The language model for analysis. A Gemini key (free tier in Google AI Studio) wins,
 * otherwise OpenAI. The model name is configurable because free model lineups change often.
 */
export function analysisModel() {
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) return google(process.env.GEMINI_MODEL || 'gemini-flash-latest');
  return openai(process.env.OPENAI_MODEL || 'gpt-4o-mini');
}
