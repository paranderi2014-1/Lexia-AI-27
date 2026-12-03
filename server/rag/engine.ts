import crypto from 'crypto';
import mammoth from 'mammoth';
import { store } from '../db/store.ts';
import { embedTexts, extractStructuredTextFromInlineData } from '../ai/provider.ts';
import type {
  DocumentChunk,
  ExtractedArticle,
  KnowledgeDocument,
  LegalBranch,
  ValidityStatus,
} from '../types.ts';

function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || !b.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function extractArticlesFromText(text: string): ExtractedArticle[] {
  const lines = text.split(/\r?\n/);
  const articles: ExtractedArticle[] = [];
  let currentChapter = 'Disposiciones Generales';
  let currentArticleNum: string | null = null;
  let currentBuffer: string[] = [];

  const chapterRegex = /^(?:LIBRO|T[ÍI]TULO|CAP[ÍI]TULO|SECCI[ÓO]N)\s+[IVXLCDM0-9]+[^\n]*/i;
  const articleRegex = /^(?:Art(?:ículo|\.?)\s*N?[°º]?\s*([0-9]+(?:\s*(?:bis|ter|quáter))?)[°º]?\.?\s*[-–:]?\s*)(.*)$/i;

  const flushArticle = () => {
    if (currentArticleNum && currentBuffer.length > 0) {
      articles.push({
        id: crypto.randomUUID(),
        numeroArticulo: currentArticleNum,
        capituloTitulo: currentChapter,
        texto: currentBuffer.join('\n').trim(),
      });
    }
    currentArticleNum = null;
    currentBuffer = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      if (currentArticleNum) currentBuffer.push('');
      continue;
    }
    if (chapterRegex.test(line)) {
      flushArticle();
      currentChapter = line.slice(0, 140);
      continue;
    }
    const artMatch = line.match(articleRegex);
    if (artMatch) {
      flushArticle();
      currentArticleNum = `Art. ${artMatch[1].trim()}`;
      if (artMatch[2]) currentBuffer.push(artMatch[2].trim());
      continue;
    }
    if (currentArticleNum) {
      currentBuffer.push(line);
    }
  }
  flushArticle();

  return articles;
}

export function extractMetadataHints(text: string): {
  numeroNorma?: string;
  fechaEmision?: string;
  organoEmisor?: string;
  relaciones: string[];
} {
  const sample = text.slice(0, 4000);
  const leyMatch = sample.match(/(?:Ley|Decreto|Resolución|Acordada|Acuerdo y Sentencia)\s*N?[°º]?\s*([0-9]{1,6}(?:\/[0-9]{2,4})?)/i);
  const fechaMatch = sample.match(/([0-9]{1,2}\s+de\s+[a-záéíóú]+\s+de\s+[0-9]{4}|[0-9]{4}-[0-9]{2}-[0-9]{2})/i);

  let organoEmisor: string | undefined;
  if (/Congreso de la Nación/i.test(sample)) organoEmisor = 'Congreso de la Nación Paraguaya';
  else if (/Corte Suprema de Justicia/i.test(sample)) organoEmisor = 'Corte Suprema de Justicia';
  else if (/Poder Ejecutivo/i.test(sample)) organoEmisor = 'Poder Ejecutivo';
  else if (/Convención Nacional Constituyente/i.test(sample)) organoEmisor = 'Convención Nacional Constituyente';

  const relaciones: string[] = [];
  const relMatches = text.matchAll(/(?:modifica|deroga|abroga|reglamenta|amplía)\s+(?:la\s+)?(?:Ley|Decreto|Art(?:ículo|\.?))\s*N?[°º]?\s*[0-9]{1,6}(?:\/[0-9]{2,4})?/gi);
  for (const m of relMatches) {
    if (!relaciones.includes(m[0]) && relaciones.length < 10) {
      relaciones.push(m[0]);
    }
  }

  return {
    numeroNorma: leyMatch ? leyMatch[0].trim() : undefined,
    fechaEmision: fechaMatch ? fechaMatch[0].trim() : undefined,
    organoEmisor,
    relaciones,
  };
}

export function chunkText(text: string, documentoId: string, articles: ExtractedArticle[]): DocumentChunk[] {
  const chunks: DocumentChunk[] = [];
  if (articles.length > 0) {
    articles.forEach((art, idx) => {
      const content = `[${art.capituloTitulo}] ${art.numeroArticulo}: ${art.texto}`.slice(0, 2200);
      chunks.push({
        id: crypto.randomUUID(),
        documentoId,
        indice: idx,
        articuloRef: art.numeroArticulo,
        contenido: content,
      });
    });
    return chunks;
  }

  const normalized = text.replace(/\s+/g, ' ').trim();
  const chunkSize = 1100;
  const overlap = 180;
  let start = 0;
  let index = 0;
  while (start < normalized.length) {
    const slice = normalized.slice(start, start + chunkSize);
    chunks.push({
      id: crypto.randomUUID(),
      documentoId,
      indice: index++,
      contenido: slice,
    });
    if (start + chunkSize >= normalized.length) break;
    start += chunkSize - overlap;
  }
  return chunks;
}

export async function extractTextFromUpload(params: {
  fileName: string;
  mimeType: string;
  base64Data?: string;
  rawText?: string;
}): Promise<string> {
  if (params.rawText && params.rawText.trim().length > 0) {
    return params.rawText.trim();
  }
  if (!params.base64Data) {
    throw new Error('No se recibió contenido ni texto para procesar.');
  }

  const buffer = Buffer.from(params.base64Data, 'base64');
  const lower = params.fileName.toLowerCase();

  if (
    lower.endsWith('.docx') ||
    params.mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const extracted = await mammoth.extractRawText({ buffer });
    return extracted.value.trim();
  }

  if (
    params.mimeType.startsWith('text/') ||
    lower.endsWith('.txt') ||
    lower.endsWith('.md') ||
    lower.endsWith('.csv')
  ) {
    return buffer.toString('utf-8').trim();
  }

  // PDF, imágenes u otros documentos compatibles con Gemini multimodal
  return extractStructuredTextFromInlineData(
    params.mimeType || 'application/pdf',
    params.base64Data,
    params.fileName
  );
}

export async function ingestDocument(input: {
  titulo: string;
  nombreArchivo: string;
  mimeType: string;
  tipoDocumental: KnowledgeDocument['tipoDocumental'];
  materia: LegalBranch;
  organoEmisor?: string;
  numeroNorma?: string;
  fechaEmision?: string;
  estadoVigencia: ValidityStatus;
  fuenteId: string;
  urlOrigen?: string;
  jerarquiaNormativa?: number;
  base64Data?: string;
  rawText?: string;
  existingDocId?: string;
  notaCambio?: string;
}): Promise<{ document: KnowledgeDocument; duplicateOf?: KnowledgeDocument }> {
  const extractedText = await extractTextFromUpload({
    fileName: input.nombreArchivo,
    mimeType: input.mimeType,
    base64Data: input.base64Data,
    rawText: input.rawText,
  });

  if (!extractedText) {
    throw new Error('No fue posible extraer texto legible del documento.');
  }

  const hashSha256 = crypto.createHash('sha256').update(extractedText).digest('hex');

  if (!input.existingDocId) {
    const duplicate = store.findDocumentByHash(hashSha256);
    if (duplicate) {
      return { document: duplicate, duplicateOf: duplicate };
    }
  }

  const hints = extractMetadataHints(extractedText);
  const articles = extractArticlesFromText(extractedText);
  const now = new Date().toISOString();

  const existing = input.existingDocId ? store.getDocumentById(input.existingDocId) : undefined;
  const docId = existing ? existing.id : crypto.randomUUID();
  const nextVersion = existing ? existing.versionActual + 1 : 1;

  const chunks = chunkText(extractedText, docId, articles);
  try {
    const textsToEmbed = chunks.slice(0, 40).map((c) => c.contenido);
    if (textsToEmbed.length > 0) {
      const vectors = await embedTexts(textsToEmbed);
      vectors.forEach((vec, i) => {
        if (chunks[i]) chunks[i].embedding = vec;
      });
    }
  } catch (err) {
    // Si falla el embedding (p. ej. límite temporal), conserva los fragmentos para búsqueda léxica exacta.
    console.warn('Advertencia al generar embeddings RAG:', err);
  }

  const doc: KnowledgeDocument = {
    id: docId,
    titulo: input.titulo.trim() || input.nombreArchivo,
    nombreArchivo: input.nombreArchivo,
    mimeType: input.mimeType,
    hashSha256,
    tipoDocumental: input.tipoDocumental,
    materia: input.materia,
    organoEmisor: input.organoEmisor?.trim() || hints.organoEmisor || 'No especificado',
    numeroNorma: input.numeroNorma?.trim() || hints.numeroNorma || 'S/N',
    fechaEmision: input.fechaEmision?.trim() || hints.fechaEmision || 'Fecha no comprobada',
    estadoVigencia: input.estadoVigencia,
    fuenteId: input.fuenteId,
    urlOrigen: input.urlOrigen?.trim() || undefined,
    jerarquiaNormativa: input.jerarquiaNormativa ?? (input.tipoDocumental === 'Ley' || input.tipoDocumental === 'Código' ? 3 : 4),
    relacionesNormativas: hints.relaciones,
    articulos: articles,
    fragmentosCount: chunks.length,
    versionActual: nextVersion,
    versiones: [
      {
        version: nextVersion,
        fecha: now,
        notaCambio: input.notaCambio || (existing ? 'Actualización normativa' : 'Incorporación inicial'),
        hashSha256,
        textoExtraido: extractedText,
      },
      ...(existing?.versiones ?? []),
    ],
    creadoEn: existing?.creadoEn ?? now,
    actualizadoEn: now,
  };

  store.saveDocument(doc, chunks);
  store.logAudit(
    existing ? 'ACTUALIZAR_DOCUMENTO' : 'INDEXAR_DOCUMENTO',
    'documentos',
    `${doc.titulo} (v${doc.versionActual}, ${chunks.length} fragmentos, ${articles.length} artículos detectados)`
  );

  return { document: doc };
}

export interface HybridSearchHit {
  documento: KnowledgeDocument;
  fragmento: DocumentChunk;
  score: number;
  lexicalScore: number;
  semanticScore: number;
  matchType: 'exacto' | 'semántico' | 'híbrido';
}

export async function hybridSearch(params: {
  query: string;
  materia?: LegalBranch;
  vigencia?: ValidityStatus | 'todas';
  jerarquiaMax?: number;
  limit?: number;
}): Promise<HybridSearchHit[]> {
  const { query, materia, vigencia, jerarquiaMax, limit = 6 } = params;
  const docs = store.getDocuments();
  const chunks = store.getChunks();
  if (docs.length === 0 || chunks.length === 0 || !query.trim()) {
    return [];
  }

  const docMap = new Map(docs.map((d) => [d.id, d]));
  const filteredChunks = chunks.filter((c) => {
    const doc = docMap.get(c.documentoId);
    if (!doc) return false;
    if (materia && materia !== 'Todas las materias' && doc.materia !== materia && doc.materia !== 'Todas las materias') {
      return false;
    }
    if (vigencia && vigencia !== 'todas' && doc.estadoVigencia !== vigencia) {
      return false;
    }
    if (jerarquiaMax && doc.jerarquiaNormativa > jerarquiaMax) {
      return false;
    }
    return true;
  });

  if (filteredChunks.length === 0) return [];

  let queryEmbedding: number[] | null = null;
  try {
    const [vec] = await embedTexts([query]);
    if (vec?.length) queryEmbedding = vec;
  } catch {
    queryEmbedding = null;
  }

  const terms = query
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);

  const hits: HybridSearchHit[] = [];

  for (const chunk of filteredChunks) {
    const doc = docMap.get(chunk.documentoId)!;
    const normalizedText = `${doc.titulo} ${doc.numeroNorma} ${chunk.articuloRef ?? ''} ${chunk.contenido}`
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    let exactHits = 0;
    for (const term of terms) {
      if (normalizedText.includes(term)) exactHits++;
    }
    const lexicalScore = terms.length > 0 ? exactHits / terms.length : 0;

    // Bonus por coincidencia exacta de número de ley o artículo
    const exactLawBoost =
      doc.numeroNorma !== 'S/N' && query.toLowerCase().includes(doc.numeroNorma.toLowerCase()) ? 0.35 : 0;
    const exactArticleBoost =
      chunk.articuloRef && query.toLowerCase().includes(chunk.articuloRef.toLowerCase()) ? 0.35 : 0;

    const semanticScore =
      queryEmbedding && chunk.embedding ? Math.max(0, cosineSimilarity(queryEmbedding, chunk.embedding)) : 0;

    const totalScore = semanticScore * 0.55 + Math.min(1, lexicalScore + exactLawBoost + exactArticleBoost) * 0.45;

    if (totalScore > 0.12 || lexicalScore > 0.25 || exactLawBoost > 0 || exactArticleBoost > 0) {
      const matchType: HybridSearchHit['matchType'] =
        semanticScore > 0.35 && lexicalScore > 0.2
          ? 'híbrido'
          : semanticScore > 0.35
            ? 'semántico'
            : 'exacto';

      hits.push({
        documento: doc,
        fragmento: chunk,
        score: Number(totalScore.toFixed(3)),
        lexicalScore: Number(lexicalScore.toFixed(3)),
        semanticScore: Number(semanticScore.toFixed(3)),
        matchType,
      });
    }
  }

  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}
