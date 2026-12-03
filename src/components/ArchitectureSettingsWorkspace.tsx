import React, { useEffect, useState } from 'react';
import { Cpu, Database, History, ShieldCheck } from 'lucide-react';
import type { AuditEntry, SystemStatus } from '../types';
import { INSTITUTIONAL_MEDIA } from '../utils/themeAssets';

interface ArchitectureSettingsWorkspaceProps {
  theme: 'light' | 'dark';
  status: SystemStatus | null;
  selectedModel: string;
  onSelectModel: (modelId: string) => void;
  reasoningDepth: 'low' | 'medium' | 'high';
  onSelectReasoningDepth: (depth: 'low' | 'medium' | 'high') => void;
}

type ArchTab = 'modelos' | 'memoria' | 'auditoria';

export const ArchitectureSettingsWorkspace: React.FC<ArchitectureSettingsWorkspaceProps> = ({
  theme,
  status,
  selectedModel,
  onSelectModel,
  reasoningDepth,
  onSelectReasoningDepth,
}) => {
  const [tab, setTab] = useState<ArchTab>('modelos');
  const [audit, setAudit] = useState<AuditEntry[]>([]);

  useEffect(() => {
    fetch('/api/audit')
      .then((r) => r.json())
      .then((d) => setAudit(d.auditoria || []))
      .catch(() => {});
  }, [tab]);

  const bannerImg =
    theme === 'dark'
      ? INSTITUTIONAL_MEDIA.justiciaRecepcion.dark
      : INSTITUTIONAL_MEDIA.justiciaRecepcion.light;

  return (
    <section className="flex-1 min-h-0 flex flex-col overflow-hidden bg-slate-50/70 dark:bg-[#060D1A] transition-colors duration-300">
      <div className="shrink-0 relative border-b border-slate-200 dark:border-slate-800 overflow-hidden">
        <img
          src={bannerImg}
          alt={INSTITUTIONAL_MEDIA.justiciaRecepcion.alt}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/90 to-white/80 dark:from-[#060D1A]/95 dark:via-[#060D1A]/90 dark:to-[#060D1A]/80" />
        <div className="relative z-10 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#0B1E3D] dark:text-white">
              Arquitectura Modular, Modelos y Seguridad Jurídica
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {status?.etapaActual || 'Configuración de motores de IA, memoria en 3 niveles y trazabilidad'}
            </p>
          </div>

          <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100/90 dark:bg-[#0B1426]/90 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setTab('modelos')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'modelos'
                  ? 'bg-[#0B1E3D] dark:bg-sky-600 text-white'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              Modelos de IA
            </button>
            <button
              type="button"
              onClick={() => setTab('memoria')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'memoria'
                  ? 'bg-[#0B1E3D] dark:bg-sky-600 text-white'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              Memoria y Etapas
            </button>
            <button
              type="button"
              onClick={() => setTab('auditoria')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'auditoria'
                  ? 'bg-[#0B1E3D] dark:bg-sky-600 text-white'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              Auditoría
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto lexia-scroll p-4 sm:p-6">
        {tab === 'modelos' && (
          <div className="max-w-4xl mx-auto space-y-4">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1426] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-[#0B1E3D] dark:text-white flex items-center gap-2">
                  <Cpu className="w-4 h-4" />
                  <span>Adaptadores de Modelos Activos</span>
                </h3>
                <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                  Motor servidor seguro (sin claves en cliente)
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {(status?.modelos || []).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectModel(m.id)}
                    className={`text-left p-3.5 rounded-xl border transition-colors space-y-1.5 ${
                      selectedModel === m.id
                        ? 'border-[#0B1E3D] dark:border-sky-500 bg-[#0B1E3D]/5 dark:bg-sky-500/10'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#0B1E3D] dark:text-white">
                        {m.nombre}
                      </span>
                      <span className="text-[11px] font-mono-tabular text-slate-500">
                        {selectedModel === m.id ? 'Seleccionado' : 'Disponible'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{m.descripcion}</p>
                    <p className="text-[11px] text-slate-400 font-mono-tabular">
                      {m.proveedor} · Archivos: Sí · Grounding: Sí
                    </p>
                  </button>
                ))}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    Profundidad de Razonamiento (Thinking Level)
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Controla la profundidad de análisis en Gemini 4 antes de responder.
                  </p>
                </div>
                <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-[#070E1C] border border-slate-200 dark:border-slate-800 text-xs">
                  {(['low', 'medium', 'high'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => onSelectReasoningDepth(lvl)}
                      className={`px-3 py-1 rounded-md font-medium transition-colors ${
                        reasoningDepth === lvl
                          ? 'bg-[#0B1E3D] dark:bg-sky-600 text-white'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {lvl === 'low' ? 'Rápido' : lvl === 'medium' ? 'Equilibrado' : 'Profundo'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'memoria' && (
          <div className="max-w-4xl mx-auto space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1426] space-y-1.5">
                <h4 className="font-display text-xs font-semibold text-[#0B1E3D] dark:text-white">
                  A. Memoria Conversacional
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Mantiene el hilo contextual de cada investigación ({status?.estadisticas.conversaciones ?? 0} sesiones persistidas). Nunca se confunde con normativa verificada.
                </p>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1426] space-y-1.5">
                <h4 className="font-display text-xs font-semibold text-[#0B1E3D] dark:text-white">
                  B. Memoria Documental (RAG)
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Indexa normas, artículos, versiones y embeddings vectoriales ({status?.estadisticas.documentos ?? 0} documentos / {status?.estadisticas.fragmentos ?? 0} fragmentos).
                </p>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1426] space-y-1.5">
                <h4 className="font-display text-xs font-semibold text-[#0B1E3D] dark:text-white">
                  C. Memoria de Trabajo
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Aísla hechos, partes, pruebas y plazos por expediente ({status?.estadisticas.expedientes ?? 0} causas activas).
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1426] space-y-2.5 text-xs">
              <h4 className="font-display text-sm font-semibold text-[#0B1E3D] dark:text-white flex items-center gap-2">
                <Database className="w-4 h-4" />
                <span>Servicios Externos y Roadmap por Etapas</span>
              </h4>
              <div className="space-y-1.5 text-slate-700 dark:text-slate-300">
                <p>
                  <ShieldCheck className="w-3.5 h-3.5 inline mr-1.5 text-emerald-600" />
                  <strong>Motor Gemini + Embeddings:</strong>{' '}
                  {status?.geminiConfigurado
                    ? 'Configurado en servidor (GEMINI_API_KEY activa).'
                    : 'Pendiente de configurar GEMINI_API_KEY en Settings > Secrets.'}
                </p>
                <p>
                  <Database className="w-3.5 h-3.5 inline mr-1.5 text-slate-500" />
                  <strong>Etapa 2 — Supabase (PostgreSQL + pgvector + Auth + Storage):</strong>{' '}
                  {status?.supabaseConfigurado
                    ? 'Variables SUPABASE detectadas.'
                    : 'Actualmente operando con persistencia local estructurada; para escalar a la nube, configura SUPABASE_URL, SUPABASE_ANON_KEY y ejecuta database/schema.sql (20 tablas + RLS + pgvector).'}
                </p>
              </div>
            </div>
          </div>
        )}

        {tab === 'auditoria' && (
          <div className="max-w-4xl mx-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1426] overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
              <History className="w-4 h-4 text-[#0B1E3D] dark:text-sky-400" />
              <h3 className="font-display text-sm font-semibold text-[#0B1E3D] dark:text-white">
                Registro de Auditoría y Trazabilidad
              </h3>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {audit.map((a) => (
                <div key={a.id} className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-[#0B1E3D] dark:text-sky-300 font-mono-tabular">
                      {a.accion}
                    </span>{' '}
                    <span className="text-slate-700 dark:text-slate-200">{a.detalle}</span>
                  </div>
                  <span className="text-slate-400 font-mono-tabular">
                    {new Date(a.fecha).toLocaleString('es-PY')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
