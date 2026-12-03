import React, { useEffect, useRef, useState } from 'react';
import {
  Briefcase,
  FileUp,
  Globe,
  Loader2,
  Paperclip,
  Scale,
  Send,
  Sparkles,
  Telescope,
  X,
} from 'lucide-react';
import {
  LEGAL_BRANCHES,
  type CaseFile,
  type Conversation,
  type IntelligenceMode,
  type LegalBranch,
} from '../types';
import { INSTITUTIONAL_MEDIA } from '../utils/themeAssets';
import { RichMessageRenderer } from './RichMessageRenderer';

interface ChatAttachment {
  nombre: string;
  mimeType: string;
  base64Data: string;
  sizeBytes: number;
}

interface ChatWorkspaceProps {
  theme: 'light' | 'dark';
  activeConversation: Conversation | null;
  mode: IntelligenceMode;
  onModeChange: (mode: IntelligenceMode) => void;
  materia: LegalBranch;
  onMateriaChange: (materia: LegalBranch) => void;
  selectedModel: string;
  deepResearch: boolean;
  onDeepResearchChange: (val: boolean) => void;
  useGoogleSearch: boolean;
  onUseGoogleSearchChange: (val: boolean) => void;
  cases: CaseFile[];
  activeCaseId: string;
  onActiveCaseChange: (id: string) => void;
  onSendMessage: (payload: {
    text: string;
    attachments: ChatAttachment[];
  }) => Promise<void>;
  isSending: boolean;
  errorMsg: string | null;
  onDismissError: () => void;
  onSendToDraft: (content: string, titleHint: string) => void;
}

const GENERAL_STARTERS = [
  'Redacta un informe ejecutivo comparando estrategias de digitalización documental.',
  'Explica con rigor técnico cómo funciona una búsqueda híbrida vectorial + léxica.',
  'Revisa y mejora la claridad de una nota formal dirigida a una entidad pública.',
];

const LEGAL_STARTERS = [
  'Analiza los requisitos esenciales del Art. 215 del Código Procesal Civil paraguayo para una demanda ordinaria.',
  'Explica el alcance y plazos del recurso de reposición y apelación en subsidio en el fuero civil.',
  'Verifica en fuentes oficiales vigentes el marco legal paraguayo sobre firma electrónica y documentos digitales.',
];

export const ChatWorkspace: React.FC<ChatWorkspaceProps> = ({
  theme,
  activeConversation,
  mode,
  onModeChange,
  materia,
  onMateriaChange,
  selectedModel,
  deepResearch,
  onDeepResearchChange,
  useGoogleSearch,
  onUseGoogleSearchChange,
  cases,
  activeCaseId,
  onActiveCaseChange,
  onSendMessage,
  isSending,
  errorMsg,
  onDismissError,
  onSendToDraft,
}) => {
  const [inputText, setInputText] = useState('');
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const threadEndRef = useRef<HTMLDivElement>(null);

  const messages = activeConversation?.mensajes ?? [];

  useEffect(() => {
    // Desplazamiento interno suave únicamente dentro del contenedor del chat
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isSending]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const loaded: ChatAttachment[] = [];
    for (const file of Array.from(files)) {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const res = reader.result as string;
          const idx = res.indexOf(',');
          resolve(idx >= 0 ? res.slice(idx + 1) : res);
        };
        reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
        reader.readAsDataURL(file);
      });
      loaded.push({
        nombre: file.name,
        mimeType: file.type || 'application/octet-stream',
        base64Data,
        sizeBytes: file.size,
      });
    }
    setAttachments((prev) => [...prev, ...loaded]);
    e.target.value = '';
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isSending) return;
    if (!inputText.trim() && attachments.length === 0) return;

    const textToSend = inputText.trim();
    const filesToSend = [...attachments];
    setInputText('');
    setAttachments([]);
    await onSendMessage({ text: textToSend, attachments: filesToSend });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const heroImage =
    theme === 'dark'
      ? INSTITUTIONAL_MEDIA.palacioJusticia.dark
      : INSTITUTIONAL_MEDIA.palacioJusticia.light;

  const activeCase = cases.find((c) => c.id === activeCaseId);

  return (
    <section className="flex-1 min-h-0 flex flex-col overflow-hidden bg-slate-50/70 dark:bg-[#060D1A] transition-colors duration-300">
      {/* Barra superior compacta de controles del chat (menús desplegables sin recorte) */}
      <div className="shrink-0 z-20 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800/80 bg-white/95 dark:bg-[#0B1426]/95 backdrop-blur-sm flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {/* Selector de Modo */}
          <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-[#070E1C] border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => onModeChange('general')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'general'
                  ? 'bg-white dark:bg-[#13223F] text-[#0B1E3D] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Inteligencia General</span>
            </button>
            <button
              type="button"
              onClick={() => onModeChange('juridico')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'juridico'
                  ? 'bg-[#0B1E3D] dark:bg-sky-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Scale className="w-3.5 h-3.5" />
              <span>Jurídico Paraguayo</span>
            </button>
          </div>

          {/* Selector desplegable de Materia Jurídica */}
          {mode === 'juridico' && (
            <select
              aria-label="Materia jurídica paraguaya"
              value={materia}
              onChange={(e) => onMateriaChange(e.target.value as LegalBranch)}
              className="h-8 px-2.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1C34] text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0B1E3D]/30 dark:focus:ring-sky-500/40"
            >
              {LEGAL_BRANCHES.map((branch) => (
                <option key={branch} value={branch}>
                  {branch}
                </option>
              ))}
            </select>
          )}

          {/* Selector desplegable de Expediente (Memoria de trabajo) */}
          <div className="inline-flex items-center gap-1.5">
            <Briefcase className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
            <select
              aria-label="Expediente vinculado"
              value={activeCaseId}
              onChange={(e) => onActiveCaseChange(e.target.value)}
              className="h-8 max-w-[200px] px-2.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1C34] text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0B1E3D]/30"
            >
              <option value="">Sin expediente activo</option>
              {cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.numeroExpediente} · {c.caratula}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Controles de profundidad y búsqueda oficial */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onUseGoogleSearchChange(!useGoogleSearch)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              useGoogleSearch
                ? 'border-[#0B1E3D] dark:border-sky-500 bg-[#0B1E3D]/8 dark:bg-sky-500/15 text-[#0B1E3D] dark:text-sky-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1C34] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
            title="Activar verificación en portales oficiales mediante búsqueda web"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Búsqueda Oficial</span>
          </button>

          <button
            type="button"
            onClick={() => onDeepResearchChange(!deepResearch)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              deepResearch
                ? 'border-[#0B1E3D] dark:border-sky-500 bg-[#0B1E3D] dark:bg-sky-600 text-white'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1C34] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
            title="Activa razonamiento jurídico profundo y mayor recuperación documental"
          >
            <Telescope className="w-3.5 h-3.5" />
            <span>Investigación Profunda</span>
          </button>
        </div>
      </div>

      {/* Hilo de mensajes con scroll estrictamente interno */}
      <div className="flex-1 min-h-0 overflow-y-auto lexia-scroll px-4 sm:px-6 py-4">
        <div className="max-w-4xl mx-auto space-y-4">
          {errorMsg && (
            <div className="flex items-start justify-between gap-3 p-3 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-800 dark:text-rose-200">
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={onDismissError}
                className="p-0.5 rounded hover:bg-rose-200/50 dark:hover:bg-rose-900/50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {activeCase && (
            <div className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1426] flex items-center justify-between gap-3 text-xs">
              <div className="min-w-0">
                <span className="font-semibold text-[#0B1E3D] dark:text-sky-300">
                  Memoria de trabajo activa:
                </span>{' '}
                <span className="text-slate-700 dark:text-slate-200 font-medium">
                  {activeCase.caratula}
                </span>{' '}
                <span className="text-slate-400 font-mono-tabular">
                  ({activeCase.numeroExpediente} · {activeCase.materia})
                </span>
              </div>
              <button
                type="button"
                onClick={() => onActiveCaseChange('')}
                className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 shrink-0"
              >
                Desvincular
              </button>
            </div>
          )}

          {messages.length === 0 ? (
            <div className="space-y-4 py-2">
              {/* Tarjeta hero con fotografía arquitectónica del Palacio de Justicia (día/noche) */}
              <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 min-h-[210px] flex items-end">
                <img
                  src={heroImage}
                  alt={INSTITUTIONAL_MEDIA.palacioJusticia.alt}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/88 to-white/65 dark:from-[#060D1A]/95 dark:via-[#060D1A]/88 dark:to-[#060D1A]/60" />

                <div className="relative z-10 p-5 sm:p-6 max-w-2xl space-y-2">
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    {mode === 'juridico'
                      ? `Motor Especializado en Derecho Paraguayo · ${materia}`
                      : 'Asistente Híbrido de Inteligencia General'}
                  </p>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1E3D] dark:text-white tracking-tight text-balance">
                    {mode === 'juridico'
                      ? 'Análisis normativo verificable, sistema RAG propio y trazabilidad jurídica.'
                      : 'Razonamiento avanzado, análisis documental, redacción y programación.'}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {mode === 'juridico'
                      ? 'Consulta el repositorio documental indexado, contrasta citas en fuentes oficiales de Paraguay (BACN, CSJ, Poder Judicial) y distingue citas verificadas de referencias pendientes.'
                      : 'Opera sin restricciones artificiales para investigación técnica, cálculo, redacción profesional o comprensión de PDFs, Word e imágenes.'}
                  </p>
                </div>
              </div>

              {/* Sugerencias rápidas operativas */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {(mode === 'juridico' ? LEGAL_STARTERS : GENERAL_STARTERS).map((prompt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onSendMessage({ text: prompt, attachments: [] })}
                    disabled={isSending}
                    className="text-left p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1426] hover:border-[#0B1E3D]/40 dark:hover:border-sky-500/50 transition-colors flex flex-col justify-between gap-2 group"
                  >
                    <span className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                      {prompt}
                    </span>
                    <span className="text-[11px] font-medium text-[#0B1E3D] dark:text-sky-400 group-hover:underline">
                      Consultar ahora
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.rol === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.rol === 'user' ? (
                  <div className="max-w-[85%] sm:max-w-[75%] rounded-xl px-4 py-3 bg-[#0B1E3D] dark:bg-[#162C52] text-white border border-[#0B1E3D] dark:border-sky-900/60 space-y-2">
                    <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.contenido}</p>
                    {msg.adjuntos && msg.adjuntos.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1 border-t border-white/15">
                        {msg.adjuntos.map((a, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1 text-[11px] text-slate-200 font-mono-tabular"
                          >
                            <Paperclip className="w-3 h-3" />
                            {a.nombre}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="w-full rounded-xl px-4 py-3.5 bg-white dark:bg-[#0B1426] border border-slate-200 dark:border-slate-800 shadow-2xs">
                    <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-slate-100 dark:border-slate-800/70 text-xs">
                      <span className="font-display font-semibold text-[#0B1E3D] dark:text-white">
                        LEXIA AI · {msg.modo === 'juridico' ? 'Inteligencia Jurídica' : 'Inteligencia General'}
                      </span>
                      <span className="text-slate-400 dark:text-slate-500 font-mono-tabular">
                        {msg.materia && msg.modo === 'juridico' ? msg.materia : 'Propósito general'}
                      </span>
                    </div>
                    <RichMessageRenderer message={msg} onSendToDraft={onSendToDraft} />
                  </div>
                )}
              </div>
            ))
          )}

          {isSending && (
            <div className="rounded-xl px-4 py-3.5 bg-white dark:bg-[#0B1426] border border-slate-200 dark:border-slate-800 flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
              <Loader2 className="w-4 h-4 animate-spin text-[#0B1E3D] dark:text-sky-400" />
              <span>
                Consultando repositorio documental RAG, ejecutando {selectedModel}
                {useGoogleSearch || deepResearch ? ' y verificando fuentes oficiales' : ''}...
              </span>
            </div>
          )}

          <div ref={threadEndRef} />
        </div>
      </div>

      {/* Cuadro de escritura anclado en la parte inferior */}
      <div className="shrink-0 border-t border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1426] px-4 sm:px-6 py-3">
        <form onSubmit={handleSubmit} className="max-w-4xl mx-auto space-y-2">
          {attachments.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {attachments.map((att, idx) => (
                <div
                  key={idx}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F1C34] text-xs text-slate-700 dark:text-slate-200"
                >
                  <FileUp className="w-3.5 h-3.5 text-[#0B1E3D] dark:text-sky-400" />
                  <span className="max-w-[180px] truncate">{att.nombre}</span>
                  <button
                    type="button"
                    onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-slate-400 hover:text-rose-600"
                    aria-label="Quitar archivo"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-end gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C] px-3 py-2 focus-within:border-[#0B1E3D] dark:focus-within:border-sky-500 transition-colors">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.docx,.txt,.md,.csv,image/*"
              onChange={handleFileSelect}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors shrink-0"
              title="Adjuntar PDF, Word (.docx), texto o imagen"
            >
              <Paperclip className="w-4 h-4" />
            </button>

            <textarea
              rows={1}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                mode === 'juridico'
                  ? 'Formula tu consulta jurídica sobre Derecho paraguayo o adjunta un documento para analizar...'
                  : 'Escribe cualquier consulta general, técnica, de redacción, cálculo o adjunta un archivo...'
              }
              className="flex-1 bg-transparent resize-none max-h-28 overflow-y-auto lexia-scroll py-1.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
            />

            <button
              type="submit"
              disabled={isSending || (!inputText.trim() && attachments.length === 0)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B1E3D] dark:bg-sky-600 hover:bg-[#132E5A] dark:hover:bg-sky-500 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors shrink-0 whitespace-nowrap"
            >
              {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span className="hidden sm:inline">Enviar</span>
            </button>
          </div>
        </form>
      </div>
    </section>
  );
};
