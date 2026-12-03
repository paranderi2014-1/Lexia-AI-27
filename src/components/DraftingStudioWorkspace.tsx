import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  FileDown,
  FilePenLine,
  FileText,
  Loader2,
  Save,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  LEGAL_BRANCHES,
  type CaseFile,
  type LegalBranch,
  type LegalDraft,
  type ProductivityTemplate,
} from '../types';
import { exportAsPdf, exportAsWord } from '../utils/exporters';
import { INSTITUTIONAL_MEDIA } from '../utils/themeAssets';

interface DraftingStudioWorkspaceProps {
  theme: 'light' | 'dark';
  cases: CaseFile[];
  selectedModel: string;
  incomingDraftSeed?: { title: string; content: string } | null;
  onClearSeed?: () => void;
}

export const DraftingStudioWorkspace: React.FC<DraftingStudioWorkspaceProps> = ({
  theme,
  cases,
  selectedModel,
  incomingDraftSeed,
  onClearSeed,
}) => {
  const [templates, setTemplates] = useState<ProductivityTemplate[]>([]);
  const [drafts, setDrafts] = useState<LegalDraft[]>([]);
  const [templateId, setTemplateId] = useState('demanda-civil');
  const [titulo, setTitulo] = useState('');
  const [materia, setMateria] = useState<LegalBranch>('Derecho Civil');
  const [expedienteId, setExpedienteId] = useState('');
  const [contexto, setContexto] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [editorTitle, setEditorTitle] = useState('');
  const [editorContent, setEditorContent] = useState('');
  const [editorStatus, setEditorStatus] = useState<'borrador_editable' | 'revisado'>('borrador_editable');
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    const [tplRes, drfRes] = await Promise.all([
      fetch('/api/drafts/templates'),
      fetch('/api/drafts'),
    ]);
    const tplData = await tplRes.json();
    const drfData = await drfRes.json();
    setTemplates(tplData.templates || []);
    setDrafts(drfData.borradores || []);
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (incomingDraftSeed) {
      setActiveDraftId(null);
      setEditorTitle(incomingDraftSeed.title);
      setEditorContent(incomingDraftSeed.content);
      setEditorStatus('borrador_editable');
      onClearSeed?.();
    }
  }, [incomingDraftSeed, onClearSeed]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contexto.trim()) {
      setErrorMsg('Describe los hechos, partes o instrucciones para redactar el borrador.');
      return;
    }
    setIsGenerating(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/drafts/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateId,
          titulo: titulo || templates.find((t) => t.id === templateId)?.nombre || 'Escrito jurídico',
          materia,
          expedienteId: expedienteId || undefined,
          contexto,
          modelId: selectedModel,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo generar el borrador');
      const created: LegalDraft = data.borrador;
      setDrafts((prev) => [created, ...prev]);
      setActiveDraftId(created.id);
      setEditorTitle(created.titulo);
      setEditorContent(created.contenido);
      setEditorStatus(created.estado);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error generando documento');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveChanges = async () => {
    if (!activeDraftId) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/drafts/${activeDraftId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titulo: editorTitle,
          contenido: editorContent,
          estado: editorStatus,
        }),
      });
      const data = await res.json();
      if (res.ok && data.borrador) {
        setDrafts((prev) => prev.map((d) => (d.id === data.borrador.id ? data.borrador : d)));
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDraft = async (id: string) => {
    await fetch(`/api/drafts/${id}`, { method: 'DELETE' });
    setDrafts((prev) => prev.filter((d) => d.id !== id));
    if (activeDraftId === id) {
      setActiveDraftId(null);
      setEditorTitle('');
      setEditorContent('');
    }
  };

  const bannerImg =
    theme === 'dark'
      ? INSTITUTIONAL_MEDIA.bibliotecaJuridica.dark
      : INSTITUTIONAL_MEDIA.bibliotecaJuridica.light;

  return (
    <section className="flex-1 min-h-0 flex flex-col overflow-hidden bg-slate-50/70 dark:bg-[#060D1A] transition-colors duration-300">
      {/* Banner compacto */}
      <div className="shrink-0 relative border-b border-slate-200 dark:border-slate-800 overflow-hidden">
        <img
          src={bannerImg}
          alt={INSTITUTIONAL_MEDIA.bibliotecaJuridica.alt}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/90 to-white/78 dark:from-[#060D1A]/95 dark:via-[#060D1A]/90 dark:to-[#060D1A]/75" />
        <div className="relative z-10 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#0B1E3D] dark:text-white">
              Estudio de Redacción y Productividad Profesional
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Todos los documentos generados son borradores editables sujetos a revisión y aprobación profesional · Exportación directa a Word y PDF
            </p>
          </div>
        </div>
      </div>

      {/* Split 2 columnas sin scroll global */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Columna izquierda: generador + biblioteca de borradores */}
        <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 overflow-y-auto lexia-scroll p-4 space-y-4 bg-white/70 dark:bg-[#091120]">
          <form onSubmit={handleGenerate} className="space-y-3">
            <h3 className="font-display text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Wand2 className="w-3.5 h-3.5 text-[#0B1E3D] dark:text-sky-400" />
              <span>Generar Escrito o Análisis Jurídico</span>
            </h3>

            {errorMsg && (
              <div className="p-2.5 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-800 dark:text-rose-200">
                {errorMsg}
              </div>
            )}

            <div className="space-y-2 text-xs">
              <select
                value={templateId}
                onChange={(e) => setTemplateId(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F1C34] text-slate-900 dark:text-slate-100 font-medium"
              >
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.categoria}: {t.nombre}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={materia}
                  onChange={(e) => setMateria(e.target.value as LegalBranch)}
                  className="h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F1C34] text-slate-800 dark:text-slate-100"
                >
                  {LEGAL_BRANCHES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>

                <select
                  value={expedienteId}
                  onChange={(e) => setExpedienteId(e.target.value)}
                  className="h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F1C34] text-slate-800 dark:text-slate-100"
                >
                  <option value="">Sin expediente</option>
                  {cases.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.numeroExpediente} · {c.caratula}
                    </option>
                  ))}
                </select>
              </div>

              <input
                type="text"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Título del documento (ej. Demanda de cumplimiento contractual)"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F1C34] text-slate-900 dark:text-slate-100"
              />

              <textarea
                rows={4}
                value={contexto}
                onChange={(e) => setContexto(e.target.value)}
                placeholder="Detalla hechos, partes, montos, fechas, pretensiones o cláusulas a analizar..."
                className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F1C34] text-slate-900 dark:text-slate-100 resize-y"
              />
            </div>

            <button
              type="submit"
              disabled={isGenerating}
              className="w-full h-9 rounded-lg bg-[#0B1E3D] dark:bg-sky-600 hover:bg-[#132E5A] dark:hover:bg-sky-500 text-white text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <FilePenLine className="w-4 h-4" />}
              <span>Generar Borrador Editable</span>
            </button>
          </form>

          {/* Borradores guardados */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <h3 className="font-display text-xs font-semibold text-slate-700 dark:text-slate-200">
              Borradores Guardados ({drafts.length})
            </h3>
            {drafts.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Aún no generaste borradores. Selecciona una herramienta arriba para comenzar.
              </p>
            ) : (
              <div className="space-y-1.5">
                {drafts.map((d) => (
                  <div
                    key={d.id}
                    className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      activeDraftId === d.id
                        ? 'border-[#0B1E3D] dark:border-sky-500 bg-[#0B1E3D]/5 dark:bg-sky-500/10'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1426] hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                    onClick={() => {
                      setActiveDraftId(d.id);
                      setEditorTitle(d.titulo);
                      setEditorContent(d.contenido);
                      setEditorStatus(d.estado);
                    }}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {d.titulo}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono-tabular">
                        {d.tipoEscrito} · {d.estado === 'revisado' ? 'Revisado' : 'Borrador editable'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteDraft(d.id);
                      }}
                      className="p-1 text-slate-400 hover:text-rose-600 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Columna derecha: Editor vivo y exportación */}
        <div className="lg:col-span-7 flex flex-col min-h-0 overflow-hidden bg-white dark:bg-[#0B1426]">
          <div className="shrink-0 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <input
              type="text"
              value={editorTitle}
              onChange={(e) => setEditorTitle(e.target.value)}
              placeholder="Título del documento en edición..."
              className="flex-1 min-w-[200px] bg-transparent text-sm font-display font-semibold text-[#0B1E3D] dark:text-white focus:outline-none"
            />

            <div className="flex flex-wrap items-center gap-1.5">
              <select
                value={editorStatus}
                onChange={(e) => setEditorStatus(e.target.value as 'borrador_editable' | 'revisado')}
                className="h-7 px-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F1C34] text-slate-700 dark:text-slate-200"
              >
                <option value="borrador_editable">Borrador editable</option>
                <option value="revisado">Revisado profesionalmente</option>
              </select>

              {activeDraftId && (
                <button
                  type="button"
                  onClick={handleSaveChanges}
                  disabled={saving}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md bg-[#0B1E3D] dark:bg-sky-600 text-white hover:opacity-90"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? 'Guardando...' : 'Guardar'}</span>
                </button>
              )}

              <button
                type="button"
                disabled={!editorContent}
                onClick={async () => {
                  await navigator.clipboard.writeText(editorContent);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copiado' : 'Copiar'}</span>
              </button>

              <button
                type="button"
                disabled={!editorContent}
                onClick={() => exportAsWord(editorTitle || 'Escrito_LEXIA', editorContent)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Word</span>
              </button>

              <button
                type="button"
                disabled={!editorContent}
                onClick={() => exportAsPdf(editorTitle || 'Escrito_LEXIA', editorContent)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 p-4 overflow-hidden">
            <textarea
              value={editorContent}
              onChange={(e) => setEditorContent(e.target.value)}
              placeholder="El borrador editable aparecerá aquí listo para revisar, ajustar y exportar a Word o PDF..."
              className="w-full h-full resize-none rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#070E1C] p-4 text-sm leading-relaxed text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0B1E3D]/25 lexia-scroll"
            />
          </div>
        </div>
      </div>
    </section>
  );
};
