import env from '../../config/env';
import { ERROR_CODES } from '../../constants/errorCodes';
import { AppError } from '../../utils/AppError';
import { Area } from '../area/area.model';
import { Category } from '../category/category.model';
import { buildFallbackReply } from './chat.fallback';
import { toGeminiContents } from './chat.history';
import { findMatchingFaqs } from './chat.faq';
import { buildSystemInstruction } from './chat.prompt';
import { ChatInput } from './chat.validation';

// @google/genai is ESM-only; load it dynamically from this CommonJS build.
type GenAIModule = typeof import('@google/genai', { with: { 'resolution-mode': 'import' } });
type GenAIClient = InstanceType<GenAIModule['GoogleGenAI']>;

let clientPromise: Promise<GenAIClient> | null = null;

const getClient = async (): Promise<GenAIClient> => {
  if (!env.GEMINI_API_KEY) {
    throw new AppError(503, 'The assistant is not configured', ERROR_CODES.SERVICE_UNAVAILABLE);
  }
  if (!clientPromise) {
    clientPromise = import('@google/genai').then(({ GoogleGenAI }) => new GoogleGenAI({ apiKey: env.GEMINI_API_KEY }));
  }
  return clientPromise;
};

const reply = async (input: ChatInput): Promise<string> => {
  const [categories, areas] = await Promise.all([
    Category.find({ isActive: true }).sort({ name: 1 }).select('name description pricePerKg acceptedExamples').lean(),
    Area.find({ isActive: true }).sort({ city: 1, name: 1 }).select('name city').lean(),
  ]);

  // Keep the assistant usable locally before a Gemini key is added.
  if (!env.GEMINI_API_KEY) {
    return buildFallbackReply(input, { categories, areas });
  }

  const systemInstruction = buildSystemInstruction({
    categories,
    areas,
    faqs: findMatchingFaqs(input.message),
  });

  let text: string | undefined;
  try {
    const client = await getClient();
    const response = await client.models.generateContent({
      model: env.GEMINI_MODEL,
      contents: toGeminiContents(input.history, input.message),
      config: { systemInstruction, temperature: 0.4, maxOutputTokens: 1500 },
    });
    text = response.text?.trim();
  } catch (error) {
    if (error instanceof AppError) throw error;
    console.error('Gemini request failed:', error instanceof Error ? error.message : error);
    throw new AppError(502, 'The assistant is unavailable right now. Please try again.', ERROR_CODES.SERVICE_UNAVAILABLE);
  }

  if (!text) {
    throw new AppError(502, 'The assistant could not answer that. Please rephrase and try again.', ERROR_CODES.SERVICE_UNAVAILABLE);
  }
  return text;
};

export const ChatService = { reply };
