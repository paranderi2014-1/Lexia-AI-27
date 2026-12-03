import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  FileDown,
  FilePenLine,
  FileText,
  HelpCircle,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { ChatMessage, VerificationBadge } from '../types';
import { exportAsPdf, exportAsWord } from '../utils/exporters';

interface RichMessageRendererProps {
  message: ChatMessage;
  onSendToDraft?: (content: string, titleHint: string) => void;
}

function getVerificationVisual(badge: VerificationBadge): {
  icon: React.ReactNode;
  textClass: string;
} {
  switch (badge) {
    case 'Fuente verificada':
      return {
        icon: <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-700 dark:text-emerald-400" />,
        textClass: 'text-emerald-800 dark:text-emerald-300',
      };
    case 'Vigencia no determinada':
      return {
        icon: <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700 dark:text-amber-400" />,
        textClass: 'text-amber-800 dark:text-amber-300',
      };
    case 'Fuente pendiente de verificación':
      return {
        icon: <HelpCircle className="w-4 h-4 shrink-0 text-slate-600 dark:text-slate-300" />,
        textClass: 'text-slate-700 dark:text-slate-300',
      };
    case 'Información insuficiente':
    default:
      return {
        icon: <ShieldAlert className="w-4 h-4 shrink-0 text-rose-700 dark:text-rose-400" />,
        textClass: 'text-rose-800 dark:text-rose-300',
      };
  }
}

function renderInlineBold(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-mono-tabular text-[12px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function StructuredMarkdown({ content }: { content: string }) {
  const blocks = content.split(/\n{2,}/);

  return (
    <div className="space-y-3 text-[14px] leading-relaxed text-slate-700 dark:text-slate-200">
      {blocks.map((block, bIdx) => {
        const trimmed = block.trim();
        if (!trimmed) return null;

        // Bloque de código
        if (trimmed.startsWith('```') && trimmed.endsWith('```')) {
          const lines = trimmed.split('\n');
          const codeBody = lines.slice(1, -1).join('\n');
          return (
            <pre
              key={bIdx}
              className="p-3 rounded-lg bg-slate-900 text-slate-100 dark:bg-[#050A14] border border-slate-800 overflow-x-auto text-xs font-mono-tabular"
            >
              <code>{codeBody}</code>
            </pre>
          );
        }

        const lines = trimmed.split('\n');
        const isBulletList = lines.every((l) => /^[-*•]\s+/.test(l.trim()));
        if (isBulletList) {
          return (
            <ul key={bIdx} className="space-y-1.5 pl-4 list-disc marker:text-slate-400">
              {lines.map((l, i) => (
                <li key={i}>{renderInlineBold(l.trim().replace(/^[-*•]\s+/, ''))}</li>
              ))}
            </ul>
          );
        }

        return (
          <div key={bIdx} className="space-y-1.5">
            {lines.map((line, lIdx) => {
              const clean = line.trim();
              if (/^#{1,3}\s+/.test(clean)) {
                return (
                  <h4
                    key={lIdx}
                    className="font-display text-[15px] font-semibold text-[#0B1E3D] dark:text-slate-100 pt-1"
                  >
                    {clean.replace(/^#{1,3}\s+/, '')}
                  </h4>
                );
              }
              if (/^[1-9]\.\s+\*\*[^*]+\*\*/.test(clean) || /^[1-9]\.\s+[A-ZÁÉÍÓÚÑ]/.test(clean)) {
                return (
                  <p key={lIdx} className="text-slate-800 dark:text-slate-100">
                    {renderInlineBold(clean)}
                  </p>
                );
              }
              return <p key={lIdx}>{renderInlineBold(clean)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}

export const RichMessageRenderer: React.FC<RichMessageRendererProps> = ({
  message,
  onSendToDraft,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.contenido);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback silencioso
    }
  };

  const verif = message.verificacion;
  const verifVisual = verif ? getVerificationVisual(verif.estadoGlobal) : null;

  return (
    <div className="space-y-3">
      <StructuredMarkdown content={message.contenido} />

      {/* Desplegable de Verificación y Referencias */}
      {verif && verifVisual && (
        <details className="group rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#081020] transition-colors">
          <summary className="flex items-center justify-between gap-3 px-3.5 py-2.5 cursor-pointer select-none text-xs">
            <div className="flex items-center gap-2 min-w-0">
              {verifVisual.icon}
              <span className={`font-semibold whitespace-nowrap ${verifVisual.textClass}`}>
                {verif.estadoGlobal}
              </span>
              <span className="text-slate-400" aria-hidden="true">·</span>
              <span className="text-slate-600 dark:text-slate-400 truncate font-mono-tabular">
                {verif.fuentesLocalesConsultadas} RAG local / {verif.fuentesWebOficiales} web oficial / {verif.citasVerificadas} verificada(s)
              </span>
            </div>
            <ChevronDown className="w-4 h-4 shrink-0 text-slate-500 transition-transform group-open:rotate-180" />
          </summary>

          <div className="px-3.5 pb-3 pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
            {verif.advertencias.length > 0 && (
              <div className="space-y-1 text-amber-800 dark:text-amber-300 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/60 rounded-md p-2.5">
                {verif.advertencias.map((adv, i) => (
                  <p key={i} className="flex items-start gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{adv}</span>
                  </p>
                ))}
              </div>
            )}

            {verif.citas.length === 0 ? (
              <p className="text-slate-500 dark:text-slate-400">
                No se detectaron citas normativas o enlaces verificables específicos en esta respuesta.
              </p>
            ) : (
              <div className="space-y-2">
                {verif.citas.map((cita, idx) => {
                  const visual = getVerificationVisual(cita.estadoVerificacion);
                  return (
                    <div
                      key={idx}
                      className="p-2.5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D182E] space-y-1"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                            {cita.titulo}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
                            {cita.origen === 'repositorio_local'
                              ? 'Repositorio Documental'
                              : cita.origen === 'busqueda_oficial'
                                ? 'Búsqueda Web Oficial'
                                : 'Mención Textual'}
                            {cita.normaOExpediente ? ` · ${cita.normaOExpediente}` : ''}
                            {cita.articulo ? ` · ${cita.articulo}` : ''}
                            {` · Vigencia: ${cita.vigencia.replace('_', ' ')}`}
                          </p>
                        </div>
                        <span className={`inline-flex items-center gap-1 shrink-0 text-[11px] font-medium ${visual.textClass}`}>
                          {visual.icon}
                          {cita.estadoVerificacion}
                        </span>
                      </div>

                      {cita.extracto && (
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                          {cita.extracto}
                        </p>
                      )}

                      {cita.url && (
                        <a
                          href={cita.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0B1E3D] dark:text-sky-300 hover:underline"
                        >
                          <span>Verificar en fuente externa</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </details>
      )}

      {/* Barra de acciones de respuesta */}
      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/70">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copiado' : 'Copiar'}</span>
        </button>

        {onSendToDraft && (
          <button
            type="button"
            onClick={() =>
              onSendToDraft(
                message.contenido,
                `Borrador desde consulta (${message.materia || message.modo})`
              )
            }
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <FilePenLine className="w-3.5 h-3.5" />
            <span>Editar como borrador</span>
          </button>
        )}

        <button
          type="button"
          onClick={() =>
            exportAsWord(
              `LEXIA AI — ${message.modo === 'juridico' ? 'Análisis Jurídico' : 'Informe'}`,
              message.contenido,
              `Modelo: ${message.modelo} · Fecha: ${new Date(message.creadoEn).toLocaleString('es-PY')}`
            )
          }
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Word</span>
        </button>

        <button
          type="button"
          onClick={() =>
            exportAsPdf(
              `LEXIA AI — ${message.modo === 'juridico' ? 'Análisis Jurídico' : 'Informe'}`,
              message.contenido,
              `Modelo: ${message.modelo} · Fecha: ${new Date(message.creadoEn).toLocaleString('es-PY')}`
            )
          }
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          <FileDown className="w-3.5 h-3.5" />
          <span>PDF</span>
        </button>

        <span className="ml-auto text-[11px] text-slate-400 dark:text-slate-500 font-mono-tabular whitespace-nowrap">
          {message.modelo} · {new Date(message.creadoEn).toLocaleTimeString('es-PY', { hour: '2-digit', minute: '2-digit' })}
        </span>
      </div>
    </div>
  );
};
