import React, { useState } from 'react';
import {
  Briefcase,
  CalendarClock,
  CheckSquare,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import {
  LEGAL_BRANCHES,
  type CaseDeadline,
  type CaseFile,
  type CaseTask,
  type LegalBranch,
} from '../types';
import { INSTITUTIONAL_MEDIA } from '../utils/themeAssets';

interface CasesWorkspaceProps {
  theme: 'light' | 'dark';
  cases: CaseFile[];
  activeCaseId: string;
  onActivateCaseInChat: (id: string) => void;
  onRefreshCases: () => Promise<void>;
}

export const CasesWorkspace: React.FC<CasesWorkspaceProps> = ({
  theme,
  cases,
  activeCaseId,
  onActivateCaseInChat,
  onRefreshCases,
}) => {
  const [selectedId, setSelectedId] = useState<string>(cases[0]?.id || '');
  const [isCreating, setIsCreating] = useState(cases.length === 0);

  // Formulario de expediente
  const [numeroExpediente, setNumeroExpediente] = useState('');
  const [caratula, setCaratula] = useState('');
  const [juzgadoTribunal, setJuzgadoTribunal] = useState('');
  const [circunscripcion, setCircunscripcion] = useState('Capital (Asunción)');
  const [materia, setMateria] = useState<LegalBranch>('Derecho Civil');
  const [partes, setPartes] = useState('');
  const [hechosClave, setHechosClave] = useState('');
  const [pruebasResumen, setPruebasResumen] = useState('');
  const [estado, setEstado] = useState<CaseFile['estado']>('activo');

  // Plazo y tarea nuevos
  const [plazoTitulo, setPlazoTitulo] = useState('');
  const [plazoFecha, setPlazoFecha] = useState('');
  const [plazoNorma, setPlazoNorma] = useState('');
  const [tareaTitulo, setTareaTitulo] = useState('');
  const [saving, setSaving] = useState(false);

  const selectedCase = cases.find((c) => c.id === selectedId) || null;

  const loadIntoForm = (c: CaseFile) => {
    setIsCreating(false);
    setSelectedId(c.id);
    setNumeroExpediente(c.numeroExpediente);
    setCaratula(c.caratula);
    setJuzgadoTribunal(c.juzgadoTribunal);
    setCircunscripcion(c.circunscripcion);
    setMateria(c.materia);
    setPartes(c.partes);
    setHechosClave(c.hechosClave);
    setPruebasResumen(c.pruebasResumen);
    setEstado(c.estado);
  };

  const resetForNew = () => {
    setIsCreating(true);
    setSelectedId('');
    setNumeroExpediente('');
    setCaratula('');
    setJuzgadoTribunal('');
    setCircunscripcion('Capital (Asunción)');
    setMateria('Derecho Civil');
    setPartes('');
    setHechosClave('');
    setPruebasResumen('');
    setEstado('activo');
  };

  const handleSaveCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caratula.trim()) return;
    setSaving(true);
    try {
      const payload: Partial<CaseFile> = {
        id: isCreating ? undefined : selectedCase?.id,
        numeroExpediente: numeroExpediente.trim() || 'S/N',
        caratula: caratula.trim(),
        juzgadoTribunal: juzgadoTribunal.trim(),
        circunscripcion: circunscripcion.trim(),
        materia,
        partes: partes.trim(),
        hechosClave: hechosClave.trim(),
        pruebasResumen: pruebasResumen.trim(),
        estado,
        plazos: isCreating ? [] : selectedCase?.plazos || [],
        tareas: isCreating ? [] : selectedCase?.tareas || [],
      };
      const res = await fetch('/api/cases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      await onRefreshCases();
      if (data.expediente) {
        loadIntoForm(data.expediente);
      }
    } finally {
      setSaving(false);
    }
  };

  const updateCaseDirect = async (updated: CaseFile) => {
    await fetch('/api/cases', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updated),
    });
    await onRefreshCases();
  };

  const handleAddDeadline = async () => {
    if (!selectedCase || !plazoTitulo.trim() || !plazoFecha) return;
    const newDeadline: CaseDeadline = {
      id: crypto.randomUUID(),
      titulo: plazoTitulo.trim(),
      fechaVencimiento: plazoFecha,
      normaProcesal: plazoNorma.trim() || 'CPC / Norma aplicable',
      estado: 'pendiente',
    };
    setPlazoTitulo('');
    setPlazoFecha('');
    setPlazoNorma('');
    await updateCaseDirect({
      ...selectedCase,
      plazos: [...selectedCase.plazos, newDeadline],
    });
  };

  const handleAddTask = async () => {
    if (!selectedCase || !tareaTitulo.trim()) return;
    const newTask: CaseTask = {
      id: crypto.randomUUID(),
      titulo: tareaTitulo.trim(),
      prioridad: 'media',
      completada: false,
    };
    setTareaTitulo('');
    await updateCaseDirect({
      ...selectedCase,
      tareas: [...selectedCase.tareas, newTask],
    });
  };

  const handleDeleteCase = async (id: string) => {
    await fetch(`/api/cases/${id}`, { method: 'DELETE' });
    await onRefreshCases();
    resetForNew();
  };

  const bannerImg =
    theme === 'dark'
      ? INSTITUTIONAL_MEDIA.despachoExpedientes.dark
      : INSTITUTIONAL_MEDIA.despachoExpedientes.light;

  return (
    <section className="flex-1 min-h-0 flex flex-col overflow-hidden bg-slate-50/70 dark:bg-[#060D1A] transition-colors duration-300">
      <div className="shrink-0 relative border-b border-slate-200 dark:border-slate-800 overflow-hidden">
        <img
          src={bannerImg}
          alt={INSTITUTIONAL_MEDIA.despachoExpedientes.alt}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/90 to-white/75 dark:from-[#060D1A]/95 dark:via-[#060D1A]/90 dark:to-[#060D1A]/75" />
        <div className="relative z-10 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#0B1E3D] dark:text-white">
              Memoria de Trabajo — Expedientes, Hechos y Plazos Procesales
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Conserva antecedentes, partes, pruebas y vencimientos de cada causa para vincularlos al razonamiento del asistente
            </p>
          </div>
          <button
            type="button"
            onClick={resetForNew}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1E3D] dark:bg-sky-600 text-white text-xs font-semibold hover:opacity-90 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nuevo Expediente</span>
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Lista de expedientes */}
        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 overflow-y-auto lexia-scroll p-4 space-y-2.5 bg-white/70 dark:bg-[#091120]">
          {cases.length === 0 ? (
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1426] text-xs text-slate-500 dark:text-slate-400 space-y-1.5">
              <Briefcase className="w-5 h-5 text-slate-400" />
              <p>Aún no hay expedientes cargados. Completa el formulario de la derecha para crear tu primer expediente.</p>
            </div>
          ) : (
            cases.map((c) => {
              const pendingDeadlines = c.plazos.filter((p) => p.estado === 'pendiente').length;
              return (
                <div
                  key={c.id}
                  onClick={() => loadIntoForm(c)}
                  className={`p-3 rounded-xl border cursor-pointer transition-colors space-y-1.5 ${
                    selectedId === c.id && !isCreating
                      ? 'border-[#0B1E3D] dark:border-sky-500 bg-white dark:bg-[#0F1C34]'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1426] hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-[#0B1E3D] dark:text-white line-clamp-2">
                      {c.caratula}
                    </p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteCase(c.id);
                      }}
                      className="text-slate-400 hover:text-rose-600 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
                    Exp. {c.numeroExpediente} · {c.materia} · {pendingDeadlines} plazo(s)
                  </p>
                  {activeCaseId === c.id ? (
                    <span className="inline-block text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                      Activo en memoria del chat
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onActivateCaseInChat(c.id);
                      }}
                      className="text-[11px] font-medium text-[#0B1E3D] dark:text-sky-400 hover:underline"
                    >
                      Activar en Asistente
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Detalle y control de plazos */}
        <div className="lg:col-span-8 overflow-y-auto lexia-scroll p-4 sm:p-6 space-y-5 bg-white dark:bg-[#0B1426]">
          <form onSubmit={handleSaveCase} className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-[#0B1E3D] dark:text-white">
                {isCreating ? 'Registrar Nuevo Expediente' : 'Ficha del Expediente'}
              </h3>
              <button
                type="submit"
                disabled={saving || !caratula.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1E3D] dark:bg-sky-600 text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Guardando...' : 'Guardar Expediente'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <input
                type="text"
                value={caratula}
                onChange={(e) => setCaratula(e.target.value)}
                placeholder="Carátula (ej. Pérez c/ Gómez s/ Indemnización)"
                className="sm:col-span-2 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C] text-slate-900 dark:text-slate-100"
              />
              <input
                type="text"
                value={numeroExpediente}
                onChange={(e) => setNumeroExpediente(e.target.value)}
                placeholder="N° Expediente / Año"
                className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C] text-slate-900 dark:text-slate-100"
              />
              <select
                value={materia}
                onChange={(e) => setMateria(e.target.value as LegalBranch)}
                className="h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C] text-slate-800 dark:text-slate-100"
              >
                {LEGAL_BRANCHES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={juzgadoTribunal}
                onChange={(e) => setJuzgadoTribunal(e.target.value)}
                placeholder="Juzgado o Tribunal"
                className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C] text-slate-900 dark:text-slate-100"
              />
              <input
                type="text"
                value={circunscripcion}
                onChange={(e) => setCircunscripcion(e.target.value)}
                placeholder="Circunscripción judicial"
                className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C] text-slate-900 dark:text-slate-100"
              />
              <input
                type="text"
                value={partes}
                onChange={(e) => setPartes(e.target.value)}
                placeholder="Partes intervinientes y patrocinantes"
                className="sm:col-span-2 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C] text-slate-900 dark:text-slate-100"
              />
              <textarea
                rows={3}
                value={hechosClave}
                onChange={(e) => setHechosClave(e.target.value)}
                placeholder="Hechos clave y estado procesal actual..."
                className="sm:col-span-2 p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C] text-slate-900 dark:text-slate-100"
              />
              <textarea
                rows={2}
                value={pruebasResumen}
                onChange={(e) => setPruebasResumen(e.target.value)}
                placeholder="Resumen de pruebas documentales, testimoniales o periciales..."
                className="sm:col-span-2 p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C] text-slate-900 dark:text-slate-100"
              />
            </div>
          </form>

          {selectedCase && !isCreating && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
              {/* Control de Plazos */}
              <div className="space-y-2.5">
                <h4 className="font-display text-xs font-semibold text-[#0B1E3D] dark:text-white flex items-center gap-1.5">
                  <CalendarClock className="w-4 h-4" />
                  <span>Control de Plazos y Vencimientos</span>
                </h4>
                <div className="flex flex-col gap-1.5 text-xs">
                  <input
                    type="text"
                    value={plazoTitulo}
                    onChange={(e) => setPlazoTitulo(e.target.value)}
                    placeholder="Actuación (ej. Contestar traslado)"
                    className="h-8 px-2.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C]"
                  />
                  <div className="flex gap-1.5">
                    <input
                      type="date"
                      value={plazoFecha}
                      onChange={(e) => setPlazoFecha(e.target.value)}
                      className="h-8 px-2 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C] font-mono-tabular"
                    />
                    <input
                      type="text"
                      value={plazoNorma}
                      onChange={(e) => setPlazoNorma(e.target.value)}
                      placeholder="Norma (ej. Art. 235 CPC)"
                      className="flex-1 h-8 px-2 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C]"
                    />
                    <button
                      type="button"
                      onClick={handleAddDeadline}
                      className="h-8 px-2.5 rounded bg-[#0B1E3D] dark:bg-sky-600 text-white font-medium"
                    >
                      Agregar
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {selectedCase.plazos.map((p) => (
                    <div
                      key={p.id}
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className={`font-medium ${p.estado === 'cumplido' ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-100'}`}>
                          {p.titulo}
                        </p>
                        <p className="text-[11px] text-slate-500 font-mono-tabular">
                          Vence: {p.fechaVencimiento} · {p.normaProcesal}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateCaseDirect({
                            ...selectedCase,
                            plazos: selectedCase.plazos.map((x) =>
                              x.id === p.id
                                ? { ...x, estado: x.estado === 'pendiente' ? 'cumplido' : 'pendiente' }
                                : x
                            ),
                          })
                        }
                        className="text-[11px] font-medium text-[#0B1E3D] dark:text-sky-400 shrink-0"
                      >
                        {p.estado === 'cumplido' ? 'Reabrir' : 'Cumplido'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Tareas del Expediente */}
              <div className="space-y-2.5">
                <h4 className="font-display text-xs font-semibold text-[#0B1E3D] dark:text-white flex items-center gap-1.5">
                  <CheckSquare className="w-4 h-4" />
                  <span>Tareas del Despacho</span>
                </h4>
                <div className="flex gap-1.5 text-xs">
                  <input
                    type="text"
                    value={tareaTitulo}
                    onChange={(e) => setTareaTitulo(e.target.value)}
                    placeholder="Nueva tarea procesal..."
                    className="flex-1 h-8 px-2.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C]"
                  />
                  <button
                    type="button"
                    onClick={handleAddTask}
                    className="h-8 px-2.5 rounded bg-[#0B1E3D] dark:bg-sky-600 text-white font-medium"
                  >
                    Agregar
                  </button>
                </div>

                <div className="space-y-1.5">
                  {selectedCase.tareas.map((t) => (
                    <label
                      key={t.id}
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center gap-2 text-xs cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={t.completada}
                        onChange={() =>
                          updateCaseDirect({
                            ...selectedCase,
                            tareas: selectedCase.tareas.map((x) =>
                              x.id === t.id ? { ...x, completada: !x.completada } : x
                            ),
                          })
                        }
                      />
                      <span className={t.completada ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-100'}>
                        {t.titulo}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
