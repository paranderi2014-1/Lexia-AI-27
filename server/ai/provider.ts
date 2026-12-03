import { GoogleGenAI, ThinkingLevel, type Part } from '@google/genai';
import type { ModelConfig } from '../types.ts';

export interface GenerateOptions {
  modelId: string;
  systemInstruction: string;
  contents: Array<{ role: 'user' | 'model'; parts: Part[] }>;
  reasoningDepth?: 'low' | 'medium' | 'high';
  enableGoogleSearch?: boolean;
}

export interface GroundingSource {
  uri: string;
  title: string;
}

export interface GenerateResult {
  text: string;
  modelUsed: string;
  groundingSources: GroundingSource[];
  latencyMs: number;
}

export interface AIModelAdapter {
  readonly config: ModelConfig;
  generate(options: GenerateOptions): Promise<GenerateResult>;
}

export const REGISTERED_MODELS: ModelConfig[] = [
  {
    id: 'gemini-4-hydrogen',
    nombre: 'LEXIA Híbrido Principal (Gemini 4 Hydrogen)',
    proveedor: 'Google Gemini',
    descripcion: 'Motor principal para razonamiento profundo, análisis jurídico paraguayo, archivos PDF/imagen y búsqueda oficial.',
    nivelRazonamientoSoportado: true,
    soportaBusquedaOficial: true,
    soportaArchivos: true,
    activo: true,
  },
  {
    id: 'gemini-3.1-flash-lite',
    nombre: 'LEXIA Ágil (Gemini 3.1 Flash Lite)',
    proveedor: 'Google Gemini',
    descripcion: 'Motor de baja latencia optimizado para síntesis rápidas, resúmenes y consultas ágiles.',
    nivelRazonamientoSoportado: false,
    soportaBusquedaOficial: true,
    soportaArchivos: true,
    activo: true,
  },
];

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY no está configurada en el servidor. Configura la clave en Settings > Secrets para activar el motor de IA.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

class GeminiAdapter implements AIModelAdapter {
  public readonly config: ModelConfig;

  constructor(config: ModelConfig) {
    this.config = config;
  }

  public async generate(options: GenerateOptions): Promise<GenerateResult> {
    const started = Date.now();
    const ai = createGeminiClient();

    const thinkingMap: Record<'low' | 'medium' | 'high', ThinkingLevel> = {
      low: ThinkingLevel.LOW,
      medium: ThinkingLevel.MEDIUM,
      high: ThinkingLevel.HIGH,
    };

    const config: Record<string, unknown> = {
      systemInstruction: options.systemInstruction,
    };

    if (this.config.nivelRazonamientoSoportado && options.reasoningDepth) {
      config.thinkingConfig = {
        thinkingLevel: thinkingMap[options.reasoningDepth],
      };
    }

    if (options.enableGoogleSearch && this.config.soportaBusquedaOficial) {
      config.tools = [{ googleSearch: {} }];
    }

    const response = await ai.models.generateContent({
      model: this.config.id,
      contents: options.contents,
      config,
    });

    const text = response.text?.trim() ?? '';
    const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const groundingSources: GroundingSource[] = [];
    const seenUris = new Set<string>();

    for (const chunk of rawChunks) {
      const web = (chunk as { web?: { uri?: string; title?: string } }).web;
      if (web?.uri && !seenUris.has(web.uri)) {
        seenUris.add(web.uri);
        groundingSources.push({
          uri: web.uri,
          title: web.title || web.uri,
        });
      }
    }

    return {
      text,
      modelUsed: this.config.id,
      groundingSources,
      latencyMs: Date.now() - started,
    };
  }
}

const adapters = new Map<string, AIModelAdapter>(
  REGISTERED_MODELS.map((m) => [m.id, new GeminiAdapter(m)])
);

export function getAdapter(modelId: string): AIModelAdapter {
  return adapters.get(modelId) ?? adapters.get('gemini-4-hydrogen')!;
}

export async function embedTexts(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const ai = createGeminiClient();
  const result = await ai.models.embedContent({
    model: 'gemini-embedding-2',
    contents: texts,
  });
  return (result.embeddings ?? []).map((e) => e.values ?? []);
}

export async function extractStructuredTextFromInlineData(
  mimeType: string,
  base64Data: string,
  fileName: string
): Promise<string> {
  const ai = createGeminiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType,
            data: base64Data,
          },
        },
        {
          text: `Extrae fielmente todo el contenido textual del archivo "${fileName}". Conserva numeración de títulos, capítulos, artículos, incisos, fechas y órgano emisor exactamente como figuran en el documento, sin resumir ni inventar texto.`,
        },
      ],
    },
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });
  return response.text?.trim() ?? '';
}
