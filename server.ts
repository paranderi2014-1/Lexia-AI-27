import 'dotenv/config';
import express from 'express';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import type { Part } from '@google/genai';
import { store } from './server/db/store.ts';
import { getAdapter, REGISTERED_MODELS } from './server/ai/provider.ts';
import { buildSystemInstruction, PRODUCTIVITY_TEMPLATES } from './server/ai/prompts.ts';
import { hybridSearch, ingestDocument } from './server/rag/engine.ts';
import { verifyLegalResponse } from './server/rag/verifier.ts';
import type {
  CaseFile,
  ChatMessage,
  Conversation,
  IntelligenceMode,
  LegalBranch,
  LegalDraft,
  ValidityStatus,
} from './server/types.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: '25mb' }));

// Estado del sistema y arquitectura modular
app.get('/api/status', (_req, res) => {
  const hasGeminiKey = Boolean(
    process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
  );
  const hasSupabase = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY);

  res.json({
    ok: true,
    etapaActual: 'Etapa 1-2 Operativa (Motor Híbrido + RAG Local + Grounding Oficial)',
    geminiConfigurado: hasGeminiKey,
    supabaseConfigurado: hasSupabase,
    modelos: REGISTERED_MODELS,
    estadisticas: {
      documentos: store.getDocuments().length,
      fragmentos: store.getChunks().length,
      conversaciones: store.getConversations().length,
      expedientes: store.getCases().length,
      borradores: store.getDrafts().length,
    },
  });
});

// Fuentes oficiales paraguayas
app.get('/api/sources', (_req, res) => {
  res.json({ fuentes: store.getSources() });
});

// Conversaciones y memoria conversacional
app.get('/api/conversations', (_req, res) => {
  res.json({ conversaciones: store.getConversations() });
});

app.delete('/api/conversations/:id', (req, res) => {
  const deleted = store.deleteConversation(req.params.id);
  res.json({ ok: deleted });
});

// Chat híbrido (Modo General & Modo Jurídico Paraguayo + RAG + Grounding + Verificador)
app.post('/api/chat', async (req, res) => {
  try {
    const body = req.body as {
      conversationId?: string;
      message: string;
      mode: IntelligenceMode;
      materia?: LegalBranch;
      modelId?: string;
      reasoningDepth?: 'low' | 'medium' | 'high';
      deepResearch?: boolean;
      useGoogleSearch?: boolean;
      expedienteId?: string;
      attachments?: Array<{
        nombre: string;
        mimeType: string;
        base64Data: string;
        sizeBytes: number;
      }>;
    };

    const userText = (body.message || '').trim();
    if (!userText && (!body.attachments || body.attachments.length === 0)) {
      res.status(400).json({ error: 'Debes ingresar una consulta o adjuntar un documento.' });
      return;
    }

    const mode: IntelligenceMode = body.mode === 'juridico' ? 'juridico' : 'general';
    const materia: LegalBranch = body.materia || 'Todas las materias';
    const modelId = body.modelId || 'gemini-4-hydrogen';
    const activeCase = body.expedienteId ? store.getCaseById(body.expedienteId) : undefined;

    // 1. Recuperación híbrida RAG en la base documental local
    const ragQuery = `${userText} ${activeCase ? activeCase.caratula : ''}`.trim();
    const ragHits = await hybridSearch({
      query: ragQuery,
      materia: mode === 'juridico' ? materia : undefined,
      limit: body.deepResearch ? 8 : 5,
    });

    const ragContextText = ragHits
      .map(
        (h, i) =>
          `[Doc ${i + 1}: ${h.documento.titulo} | Norma: ${h.documento.numeroNorma} | Vigencia: ${h.documento.estadoVigencia} | ${h.fragmento.articuloRef || 'Fragmento'} | Score: ${h.score}]\n${h.fragmento.contenido}`
      )
      .join('\n\n');

    // 2. Construcción de prompt y memoria conversacional
    let conversation: Conversation | undefined = body.conversationId
      ? store.getConversationById(body.conversationId)
      : undefined;

    if (!conversation) {
      const now = new Date().toISOString();
      conversation = {
        id: crypto.randomUUID(),
        titulo: (userText || body.attachments?.[0]?.nombre || 'Nueva consulta').slice(0, 68),
        modo: mode,
        materia,
        expedienteId: activeCase?.id,
        modelo: modelId,
        mensajes: [],
        creadoEn: now,
        actualizadoEn: now,
      };
    } else {
      conversation.modo = mode;
      conversation.materia = materia;
      conversation.expedienteId = activeCase?.id;
      conversation.modelo = modelId;
    }

    const historyContents: Array<{ role: 'user' | 'model'; parts: Part[] }> = conversation.mensajes
      .slice(-10)
      .map((m) => ({
        role: m.rol === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.contenido }],
      }));

    const userParts: Part[] = [];
    if (body.attachments?.length) {
      for (const att of body.attachments) {
        if (att.mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
          const mammothMod = await import('mammoth');
          const extracted = await mammothMod.default.extractRawText({
            buffer: Buffer.from(att.base64Data, 'base64'),
          });
          userParts.push({
            text: `[Contenido extraído del archivo Word "${att.nombre}"]\n${extracted.value}`,
          });
        } else if (att.mimeType.startsWith('text/')) {
          const decoded = Buffer.from(att.base64Data, 'base64').toString('utf-8');
          userParts.push({
            text: `[Contenido del archivo "${att.nombre}"]\n${decoded}`,
          });
        } else {
          userParts.push({
            inlineData: {
              mimeType: att.mimeType || 'application/pdf',
              data: att.base64Data,
            },
          });
        }
      }
    }

    const enrichedPrompt =
      mode === 'juridico' && body.useGoogleSearch
        ? `${userText}\n\n(Si realizas búsqueda web para verificar legislación o jurisprudencia paraguaya, prioriza estrictamente fuentes oficiales de Paraguay: bacn.gov.py, csj.gov.py, pj.gov.py y gacetaoficial.gov.py).`
        : userText;

    userParts.push({ text: enrichedPrompt || 'Analiza el archivo adjunto.' });
    historyContents.push({ role: 'user', parts: userParts });

    const systemInstruction = buildSystemInstruction({
      mode,
      materia,
      deepResearch: body.deepResearch,
      activeCase,
      ragContextText,
    });

    // 3. Ejecución en el adaptador modular
    const adapter = getAdapter(modelId);
    const result = await adapter.generate({
      modelId,
      systemInstruction,
      contents: historyContents,
      reasoningDepth: body.deepResearch ? 'high' : body.reasoningDepth || 'medium',
      enableGoogleSearch: Boolean(body.useGoogleSearch || body.deepResearch),
    });

    // 4. Verificación jurídica de citas y enlaces
    const verificacion = verifyLegalResponse({
      mode,
      responseText: result.text,
      ragHits,
      groundingSources: result.groundingSources,
    });

    const now = new Date().toISOString();
    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      rol: 'user',
      contenido: userText || `Archivo adjunto: ${body.attachments?.map((a) => a.nombre).join(', ')}`,
      modo: mode,
      modelo: modelId,
      materia,
      adjuntos: body.attachments?.map((a) => ({
        nombre: a.nombre,
        mimeType: a.mimeType,
        sizeBytes: a.sizeBytes,
      })),
      creadoEn: now,
    };

    const assistantMsg: ChatMessage = {
      id: crypto.randomUUID(),
      rol: 'assistant',
      contenido: result.text,
      modo: mode,
      modelo: result.modelUsed,
      materia,
      verificacion,
      creadoEn: new Date().toISOString(),
    };

    conversation.mensajes.push(userMsg, assistantMsg);
    conversation.actualizadoEn = assistantMsg.creadoEn;
    store.saveConversation(conversation);
    store.logAudit(
      'CONSULTA_IA',
      'consultas',
      `Modo ${mode} · Modelo ${result.modelUsed} · Verificación: ${verificacion.estadoGlobal}`
    );

    res.json({
      conversation,
      assistantMessage: assistantMsg,
      latencyMs: result.latencyMs,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error interno en el motor de LEXIA AI.';
    res.status(500).json({ error: message });
  }
});

// Base documental y motor de ingestión RAG
app.get('/api/documents', (_req, res) => {
  res.json({ documentos: store.getDocuments() });
});

app.post('/api/documents/ingest', async (req, res) => {
  try {
    const body = req.body as {
      titulo: string;
      nombreArchivo: string;
      mimeType: string;
      tipoDocumental: 'Ley' | 'Código' | 'Decreto' | 'Resolución' | 'Sentencia' | 'Gaceta Oficial' | 'Doctrina' | 'Expediente' | 'Contrato' | 'Otro';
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
    };

    const result = await ingestDocument(body);
    if (result.duplicateOf) {
      res.status(409).json({
        error: `Documento duplicado detectado (SHA-256 coincidente con "${result.duplicateOf.titulo}").`,
        duplicateOf: result.duplicateOf,
      });
      return;
    }

    res.json({ documento: result.document });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error al procesar el documento.';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/documents/:id', (req, res) => {
  const deleted = store.deleteDocument(req.params.id);
  res.json({ ok: deleted });
});

// Búsqueda jurídica híbrida (semántica + exacta + filtros)
app.post('/api/search', async (req, res) => {
  try {
    const body = req.body as {
      query: string;
      materia?: LegalBranch;
      vigencia?: ValidityStatus | 'todas';
      jerarquiaMax?: number;
      searchOfficialWeb?: boolean;
    };

    const hits = await hybridSearch({
      query: body.query || '',
      materia: body.materia,
      vigencia: body.vigencia,
      jerarquiaMax: body.jerarquiaMax,
      limit: 12,
    });

    let webSummary: string | null = null;
    let webSources: Array<{ uri: string; title: string }> = [];

    if (body.searchOfficialWeb && body.query?.trim()) {
      const adapter = getAdapter('gemini-4-hydrogen');
      const webRes = await adapter.generate({
        modelId: 'gemini-4-hydrogen',
        systemInstruction:
          'Eres un investigador jurídico especializado en Derecho paraguayo. Busca exclusivamente en fuentes oficiales de Paraguay (bacn.gov.py, csj.gov.py, pj.gov.py, gacetaoficial.gov.py). Resume con rigor los hallazgos verificables sin inventar normas ni sentencias.',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Investiga en fuentes oficiales paraguayas sobre: ${body.query}${
                  body.materia && body.materia !== 'Todas las materias' ? ` (Materia: ${body.materia})` : ''
                }. Indica normas aplicables, estado de vigencia si consta y enlaces exactos.`,
              },
            ],
          },
        ],
        reasoningDepth: 'medium',
        enableGoogleSearch: true,
      });
      webSummary = webRes.text;
      webSources = webRes.groundingSources;
      store.logAudit('BUSQUEDA_OFICIAL_WEB', 'consultas', `Consulta oficial: "${body.query.slice(0, 80)}"`);
    }

    res.json({
      hits: hits.map((h) => ({
        documentoId: h.documento.id,
        titulo: h.documento.titulo,
        numeroNorma: h.documento.numeroNorma,
        materia: h.documento.materia,
        estadoVigencia: h.documento.estadoVigencia,
        organoEmisor: h.documento.organoEmisor,
        jerarquiaNormativa: h.documento.jerarquiaNormativa,
        urlOrigen: h.documento.urlOrigen,
        articuloRef: h.fragmento.articuloRef,
        extracto: h.fragmento.contenido,
        score: h.score,
        lexicalScore: h.lexicalScore,
        semanticScore: h.semanticScore,
        matchType: h.matchType,
      })),
      webSummary,
      webSources,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error en la búsqueda jurídica.';
    res.status(500).json({ error: message });
  }
});

// Productividad profesional: plantillas, generación de borradores editables y análisis
app.get('/api/drafts/templates', (_req, res) => {
  res.json({ templates: PRODUCTIVITY_TEMPLATES });
});

app.get('/api/drafts', (_req, res) => {
  res.json({ borradores: store.getDrafts() });
});

app.post('/api/drafts/generate', async (req, res) => {
  try {
    const body = req.body as {
      templateId: string;
      titulo: string;
      materia: LegalBranch;
      expedienteId?: string;
      contexto: string;
      modelId?: string;
    };

    const template = PRODUCTIVITY_TEMPLATES.find((t) => t.id === body.templateId) ?? PRODUCTIVITY_TEMPLATES[0];
    const activeCase = body.expedienteId ? store.getCaseById(body.expedienteId) : undefined;

    const ragHits = await hybridSearch({
      query: `${body.titulo} ${body.contexto}`.slice(0, 400),
      materia: body.materia,
      limit: 4,
    });

    const ragContextText = ragHits
      .map((h) => `[${h.documento.titulo} · ${h.documento.numeroNorma}]\n${h.fragmento.contenido}`)
      .join('\n\n');

    const systemInstruction = buildSystemInstruction({
      mode: 'juridico',
      materia: body.materia,
      activeCase,
      ragContextText,
    });

    const adapter = getAdapter(body.modelId || 'gemini-4-hydrogen');
    const result = await adapter.generate({
      modelId: body.modelId || 'gemini-4-hydrogen',
      systemInstruction: `${systemInstruction}\n\n[MODO PRODUCTIVIDAD JURÍDICA]\n${template.instruccion}\nIMPORTANTE: Entrega el borrador completo en formato limpio y editable, encabezado por la nota: "BORRADOR EDITABLE — SUJETO A REVISIÓN Y APROBACIÓN PROFESIONAL". No inventes números de fojas, sentencias o artículos que no consten en la evidencia.`,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `Tipo de documento: ${template.nombre}\nTítulo: ${body.titulo}\nMateria: ${body.materia}\nInstrucciones y hechos del caso:\n${body.contexto}`,
            },
          ],
        },
      ],
      reasoningDepth: 'high',
      enableGoogleSearch: true,
    });

    const now = new Date().toISOString();
    const draft: LegalDraft = {
      id: crypto.randomUUID(),
      titulo: body.titulo || template.nombre,
      tipoEscrito: template.nombre,
      materia: body.materia,
      expedienteId: activeCase?.id,
      contenido: result.text,
      estado: 'borrador_editable',
      creadoEn: now,
      actualizadoEn: now,
    };

    store.saveDraft(draft);
    store.logAudit('GENERAR_BORRADOR', 'documentos_internos', `${draft.titulo} (${draft.tipoEscrito})`);
    res.json({ borrador: draft });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error al generar borrador jurídico.';
    res.status(500).json({ error: message });
  }
});

app.put('/api/drafts/:id', (req, res) => {
  const existing = store.getDrafts().find((d) => d.id === req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'Borrador no encontrado.' });
    return;
  }
  const updated: LegalDraft = {
    ...existing,
    titulo: req.body.titulo ?? existing.titulo,
    contenido: req.body.contenido ?? existing.contenido,
    estado: req.body.estado ?? existing.estado,
    actualizadoEn: new Date().toISOString(),
  };
  store.saveDraft(updated);
  res.json({ borrador: updated });
});

app.delete('/api/drafts/:id', (req, res) => {
  res.json({ ok: store.deleteDraft(req.params.id) });
});

// Memoria de trabajo: expedientes, plazos y tareas
app.get('/api/cases', (_req, res) => {
  res.json({ expedientes: store.getCases() });
});

app.post('/api/cases', (req, res) => {
  const now = new Date().toISOString();
  const body = req.body as Partial<CaseFile>;
  const caseFile: CaseFile = {
    id: body.id || crypto.randomUUID(),
    numeroExpediente: body.numeroExpediente || 'S/N',
    caratula: body.caratula || 'Expediente sin carátula',
    juzgadoTribunal: body.juzgadoTribunal || '',
    circunscripcion: body.circunscripcion || 'Capital (Asunción)',
    materia: body.materia || 'Derecho Civil',
    partes: body.partes || '',
    hechosClave: body.hechosClave || '',
    pruebasResumen: body.pruebasResumen || '',
    estado: body.estado || 'activo',
    plazos: body.plazos || [],
    tareas: body.tareas || [],
    borradoresIds: body.borradoresIds || [],
    creadoEn: body.creadoEn || now,
    actualizadoEn: now,
  };
  store.saveCase(caseFile);
  store.logAudit('GUARDAR_EXPEDIENTE', 'expedientes', `${caseFile.numeroExpediente} — ${caseFile.caratula}`);
  res.json({ expediente: caseFile });
});

app.delete('/api/cases/:id', (req, res) => {
  res.json({ ok: store.deleteCase(req.params.id) });
});

// Auditoría del sistema
app.get('/api/audit', (_req, res) => {
  res.json({ auditoria: store.getAuditLog() });
});

// Vite middleware en desarrollo o archivos estáticos en producción
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LEXIA AI servidor activo en http://0.0.0.0:${PORT}`);
  });
}

startServer();
