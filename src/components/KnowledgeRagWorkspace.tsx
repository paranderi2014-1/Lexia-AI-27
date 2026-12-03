import React, { useRef, useState } from 'react';
import {
  BookOpen,
  Database,
  ExternalLink,
  FilePlus2,
  FileText,
  Globe,
  Layers,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  LEGAL_BRANCHES,
  type HybridSearchHitDTO,
  type KnowledgeDocument,
  type LegalBranch,
  type OfficialSource,
  type ValidityStatus,
} from '../types';
import { INSTITUTIONAL_MEDIA } from '../utils/themeAssets';

interface KnowledgeRagWorkspaceProps {
  theme: 'light' | 'dark';
  sources: OfficialSource[];
  documents: KnowledgeDocument[];
  onRefreshDocuments: () => Promise<void>;
}

type RagTab = 'busqueda' | 'repositorio' | 'fuentes';

const VALIDITY_LABELS: Record<ValidityStatus, string> = {
  vigente: 'Vigente',
  modificada: 'Modificada',
  derogada: 'Derogada',
  no_comprobada: 'Vigencia no comprobada',
};

export const KnowledgeRagWorkspace: React.FC<KnowledgeRagWorkspaceProps> = ({
  theme,
  sources,
  documents,
  onRefreshDocuments,
}) => {
  const [tab, setTab] = useState<RagTab>('busqueda');

  // Estado de Búsqueda Híbrida
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMateria, setFilterMateria] = useState<LegalBranch>('Todas las materias');
  const [filterVigencia, setFilterVigencia] = useState<ValidityStatus | 'todas'>('todas');
  const [filterJerarquia, setFilterJerarquia] = useState<number>(5);
  const [searchOfficialWeb, setSearchOfficialWeb] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [hits, setHits] = useState<HybridSearchHitDTO[]>([]);
  const [webSummary, setWebSummary] = useState<string | null>(null);
  const [webSources, setWebSources] = useState<Array<{ uri: string; title: string }>>([]);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Estado de Carga / Ingestión Documental
  const [titulo, setTitulo] = useState('');
  const [tipoDocumental, setTipoDocumental] = useState<KnowledgeDocument['tipoDocumental']>('Ley');
  const [docMateria, setDocMateria] = useState<LegalBranch>('Derecho Civil');
  const [numeroNorma, setNumeroNorma] = useState('');
  const [organoEmisor, setOrganoEmisor] = useState('');
  const [fechaEmision, setFechaEmision] = useState('');
  const [estadoVigencia, setEstadoVigencia] = useState<ValidityStatus>('vigente');
  const [fuenteId, setFuenteId] = useState('src-bacn');
  const [urlOrigen, setUrlOrigen] = useState('');
  const [jerarquiaNormativa, setJerarquiaNormativa] = useState<number>(3);
  const [rawText, setRawText] = useState('');
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    mimeType: string;
    base64Data: string;
  } | null>(null);
  const [updatingDocId, setUpdatingDocId] = useState<string>('');
  const [notaCambio, setNotaCambio] = useState('');
  const [isIngesting, setIsIngesting] = useState(false);
  const [ingestFeedback, setIngestFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [selectedDocPreview, setSelectedDocPreview] = useState<KnowledgeDocument | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const bannerImage =
    theme === 'dark' ? INSTITUTIONAL_MEDIA.tribunales.dark : INSTITUTIONAL_MEDIA.tribunales.light;

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    setSearchError(null);
    try {
      const res = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: searchQuery,
          materia: filterMateria,
          vigencia: filterVigencia,
          jerarquiaMax: filterJerarquia,
          searchOfficialWeb,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error en búsqueda jurídica');
      setHits(data.hits || []);
      setWebSummary(data.webSummary || null);
      setWebSources(data.webSources || []);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Error al ejecutar búsqueda');
    } finally {
      setIsSearching(false);
    }
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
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
    setSelectedFile({
      name: file.name,
      mimeType: file.type || 'application/octet-stream',
      base64Data,
    });
    if (!titulo) {
      setTitulo(file.name.replace(/\.[^.]+$/, ''));
    }
    e.target.value = '';
  };

  const handleIngest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile && !rawText.trim()) {
      setIngestFeedback({ type: 'err', msg: 'Adjunta un archivo (PDF, Word, TXT) o pega el texto normativo.' });
      return;
    }
    setIsIngesting(true);
    setIngestFeedback(null);
    try {
      const res = await fetch('/api/documents/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titulo: titulo || selectedFile?.name || 'Documento normativo',
          nombreArchivo: selectedFile?.name || `${(titulo || 'texto').slice(0, 30)}.txt`,
          mimeType: selectedFile?.mimeType || 'text/plain',
          tipoDocumental,
          materia: docMateria,
          organoEmisor,
          numeroNorma,
          fechaEmision,
          estadoVigencia,
          fuenteId,
          urlOrigen,
          jerarquiaNormativa,
          base64Data: selectedFile?.base64Data,
          rawText: rawText.trim() || undefined,
          existingDocId: updatingDocId || undefined,
          notaCambio: notaCambio.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al indexar el documento');

      setIngestFeedback({
        type: 'ok',
        msg: `Indexado "${data.documento.titulo}" (v${data.documento.versionActual}) · ${data.documento.articulos.length} artículos y ${data.documento.fragmentosCount} fragmentos vectorizados.`,
      });
      setTitulo('');
      setNumeroNorma('');
      setOrganoEmisor('');
      setFechaEmision('');
      setUrlOrigen('');
      setRawText('');
      setSelectedFile(null);
      setUpdatingDocId('');
      setNotaCambio('');
      await onRefreshDocuments();
    } catch (err) {
      setIngestFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'No fue posible procesar el documento',
      });
    } finally {
      setIsIngesting(false);
    }
  };

  const handleDeleteDoc = async (id: string) => {
    await fetch(`/api/documents/${id}`, { method: 'DELETE' });
    if (selectedDocPreview?.id === id) setSelectedDocPreview(null);
    await onRefreshDocuments();
  };

  return (
    <section className="flex-1 min-h-0 flex flex-col overflow-hidden bg-slate-50/70 dark:bg-[#060D1A] transition-colors duration-300">
      {/* Encabezado arquitectónico compacto + pestañas */}
      <div className="shrink-0 relative border-b border-slate-200 dark:border-slate-800 overflow-hidden">
        <img
          src={bannerImage}
          alt={INSTITUTIONAL_MEDIA.tribunales.alt}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/90 to-white/80 dark:from-[#060D1A]/95 dark:via-[#060D1A]/90 dark:to-[#060D1A]/80" />

        <div className="relative z-10 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#0B1E3D] dark:text-white">
              Base de Conocimiento Jurídico y Motor RAG Híbrido
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Búsqueda vectorial (gemini-embedding-2) + coincidencia exacta por ley/artículo + fuentes oficiales de Paraguay
            </p>
          </div>

          <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100/90 dark:bg-[#0B1426]/90 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setTab('busqueda')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'busqueda'
                  ? 'bg-[#0B1E3D] dark:bg-sky-600 text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              Búsqueda Híbrida
            </button>
            <button
              type="button"
              onClick={() => setTab('repositorio')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'repositorio'
                  ? 'bg-[#0B1E3D] dark:bg-sky-600 text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              Repositorio ({documents.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('fuentes')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'fuentes'
                  ? 'bg-[#0B1E3D] dark:bg-sky-600 text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              Fuentes Oficiales ({sources.length})
            </button>
          </div>
        </div>
      </div>

      {/* Contenido con scroll interno controlado */}
      <div className="flex-1 min-h-0 overflow-y-auto lexia-scroll p-4 sm:p-6">
        {tab === 'busqueda' && (
          <div className="max-w-5xl mx-auto space-y-4">
            <form
              onSubmit={handleSearch}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1426] space-y-3"
            >
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar por número de ley, artículo, carátula, concepto jurídico o texto exacto..."
                    className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0B1E3D]/30"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSearching || !searchQuery.trim()}
                  className="h-10 px-4 rounded-lg bg-[#0B1E3D] dark:bg-sky-600 hover:bg-[#132E5A] dark:hover:bg-sky-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50 whitespace-nowrap"
                >
                  {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                  <span>Ejecutar Búsqueda Híbrida</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <select
                  value={filterMateria}
                  onChange={(e) => setFilterMateria(e.target.value as LegalBranch)}
                  className="h-8 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C] text-slate-700 dark:text-slate-200"
                >
                  {LEGAL_BRANCHES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>

                <select
                  value={filterVigencia}
                  onChange={(e) => setFilterVigencia(e.target.value as ValidityStatus | 'todas')}
                  className="h-8 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C] text-slate-700 dark:text-slate-200"
                >
                  <option value="todas">Cualquier vigencia</option>
                  <option value="vigente">Solo vigentes</option>
                  <option value="modificada">Modificadas</option>
                  <option value="derogada">Derogadas</option>
                  <option value="no_comprobada">Vigencia no comprobada</option>
                </select>

                <select
                  value={filterJerarquia}
                  onChange={(e) => setFilterJerarquia(Number(e.target.value))}
                  className="h-8 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C] text-slate-700 dark:text-slate-200"
                >
                  <option value={5}>Toda jerarquía normativa</option>
                  <option value={1}>Nivel 1: Constitución Nacional</option>
                  <option value={2}>Hasta Nivel 2: Tratados Internacionales</option>
                  <option value={3}>Hasta Nivel 3: Leyes y Códigos</option>
                  <option value={4}>Hasta Nivel 4: Decretos y Acordadas</option>
                </select>

                <label className="inline-flex items-center gap-2 ml-auto cursor-pointer text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={searchOfficialWeb}
                    onChange={(e) => setSearchOfficialWeb(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <Globe className="w-3.5 h-3.5 text-[#0B1E3D] dark:text-sky-400" />
                  <span>Consultar portales oficiales (BACN / CSJ / PJ)</span>
                </label>
              </div>
            </form>

            {searchError && (
              <div className="p-3 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-800 dark:text-rose-200">
                {searchError}
              </div>
            )}

            {/* Resultados Locales RAG */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <Database className="w-4 h-4 text-[#0B1E3D] dark:text-sky-400" />
                    <span>Coincidencias en Base Documental ({hits.length})</span>
                  </h3>
                </div>

                {hits.length === 0 ? (
                  <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1426] text-xs text-slate-600 dark:text-slate-400 space-y-2">
                    <p>
                      {documents.length === 0
                        ? 'El repositorio documental local aún no contiene normas cargadas. Incorpora leyes, sentencias o códigos en la pestaña "Repositorio" para activar la recuperación vectorial local.'
                        : 'No se encontraron fragmentos que coincidan con tu consulta y filtros actuales.'}
                    </p>
                  </div>
                ) : (
                  hits.map((h, i) => (
                    <div
                      key={i}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1426] space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-semibold text-[#0B1E3D] dark:text-white">
                            {h.titulo}
                          </h4>
                          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                            {h.numeroNorma} · {h.materia} · {VALIDITY_LABELS[h.estadoVigencia]}
                            {h.articuloRef ? ` · ${h.articuloRef}` : ''}
                          </p>
                        </div>
                        <span className="text-xs font-mono-tabular text-slate-600 dark:text-sky-300 shrink-0">
                          {h.matchType} ({Math.round(h.score * 100)}%)
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                        {h.extracto}
                      </p>
                    </div>
                  ))
                )}
              </div>

              {/* Resultados en Portales Oficiales */}
              <div className="lg:col-span-5 space-y-3">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#0B1E3D] dark:text-sky-400" />
                  <span>Verificación en Fuentes Oficiales PY</span>
                </h3>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1426] space-y-3">
                  {webSummary ? (
                    <>
                      <p className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                        {webSummary}
                      </p>
                      {webSources.length > 0 && (
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            Enlaces recuperados en búsqueda:
                          </p>
                          {webSources.map((s, idx) => (
                            <a
                              key={idx}
                              href={s.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center justify-between gap-2 p-2 rounded-md border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-xs text-[#0B1E3D] dark:text-sky-300"
                            >
                              <span className="truncate">{s.title}</span>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            </a>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Ejecuta una búsqueda con la opción de portales oficiales activada para contrastar normas en BACN, CSJ y Poder Judicial.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'repositorio' && (
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Formulario de Ingestión y Actualización */}
            <form
              onSubmit={handleIngest}
              className="lg:col-span-5 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1426] space-y-3 h-fit"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-[#0B1E3D] dark:text-white flex items-center gap-2">
                  <FilePlus2 className="w-4 h-4" />
                  <span>{updatingDocId ? 'Actualizar Versión Normativa' : 'Incorporar Documento al RAG'}</span>
                </h3>
                {updatingDocId && (
                  <button
                    type="button"
                    onClick={() => setUpdatingDocId('')}
                    className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  >
                    Cancelar actualización
                  </button>
                )}
              </div>

              {ingestFeedback && (
                <div
                  className={`p-2.5 rounded-lg text-xs border ${
                    ingestFeedback.type === 'ok'
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                      : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                  }`}
                >
                  {ingestFeedback.msg}
                </div>
              )}

              <div>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".pdf,.docx,.txt,.md"
                  onChange={handleFilePick}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="w-full py-2.5 px-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 hover:border-[#0B1E3D] dark:hover:border-sky-500 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2 transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  <span>{selectedFile ? selectedFile.name : 'Seleccionar PDF, Word (.docx) o TXT'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <input
                  type="text"
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  placeholder="Título (ej. Código Procesal Civil)"
                  className="sm:col-span-2 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C] text-slate-900 dark:text-slate-100"
                />

                <select
                  value={tipoDocumental}
                  onChange={(e) => setTipoDocumental(e.target.value as KnowledgeDocument['tipoDocumental'])}
                  className="h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C] text-slate-800 dark:text-slate-100"
                >
                  <option value="Ley">Ley</option>
                  <option value="Código">Código</option>
                  <option value="Decreto">Decreto</option>
                  <option value="Resolución">Resolución / Acordada</option>
                  <option value="Sentencia">Acuerdo y Sentencia</option>
                  <option value="Gaceta Oficial">Gaceta Oficial</option>
                  <option value="Doctrina">Doctrina</option>
                  <option value="Contrato">Contrato</option>
                  <option value="Expediente">Expediente</option>
                </select>

                <select
                  value={docMateria}
                  onChange={(e) => setDocMateria(e.target.value as LegalBranch)}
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
                  value={numeroNorma}
                  onChange={(e) => setNumeroNorma(e.target.value)}
                  placeholder="N° Norma (ej. Ley 1337/88)"
                  className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C] text-slate-900 dark:text-slate-100"
                />

                <input
                  type="text"
                  value={organoEmisor}
                  onChange={(e) => setOrganoEmisor(e.target.value)}
                  placeholder="Órgano emisor"
                  className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C] text-slate-900 dark:text-slate-100"
                />

                <select
                  value={estadoVigencia}
                  onChange={(e) => setEstadoVigencia(e.target.value as ValidityStatus)}
                  className="h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C] text-slate-800 dark:text-slate-100"
                >
                  <option value="vigente">Vigente</option>
                  <option value="modificada">Modificada</option>
                  <option value="derogada">Derogada</option>
                  <option value="no_comprobada">Vigencia no comprobada</option>
                </select>

                <select
                  value={fuenteId}
                  onChange={(e) => setFuenteId(e.target.value)}
                  className="h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C] text-slate-800 dark:text-slate-100"
                >
                  {sources.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.sigla}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  value={fechaEmision}
                  onChange={(e) => setFechaEmision(e.target.value)}
                  placeholder="Fecha emisión (YYYY-MM-DD)"
                  className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C] text-slate-900 dark:text-slate-100"
                />

                <select
                  value={jerarquiaNormativa}
                  onChange={(e) => setJerarquiaNormativa(Number(e.target.value))}
                  className="h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C] text-slate-800 dark:text-slate-100"
                >
                  <option value={1}>Jerarquía 1: Constitución</option>
                  <option value={2}>Jerarquía 2: Tratados</option>
                  <option value={3}>Jerarquía 3: Leyes / Códigos</option>
                  <option value={4}>Jerarquía 4: Decretos / Acordadas</option>
                  <option value={5}>Jerarquía 5: Resoluciones / Otros</option>
                </select>

                <input
                  type="url"
                  value={urlOrigen}
                  onChange={(e) => setUrlOrigen(e.target.value)}
                  placeholder="URL oficial verificable (opcional)"
                  className="sm:col-span-2 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C] text-slate-900 dark:text-slate-100"
                />

                {updatingDocId && (
                  <input
                    type="text"
                    value={notaCambio}
                    onChange={(e) => setNotaCambio(e.target.value)}
                    placeholder="Nota de modificación / actualización normativa"
                    className="sm:col-span-2 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C] text-slate-900 dark:text-slate-100"
                  />
                )}
              </div>

              <textarea
                rows={4}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="O pega aquí el texto oficial de la ley, artículos o sentencia para extraer artículos y vectorizar..."
                className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C] text-xs text-slate-900 dark:text-slate-100 resize-y"
              />

              <button
                type="submit"
                disabled={isIngesting}
                className="w-full h-9 rounded-lg bg-[#0B1E3D] dark:bg-sky-600 hover:bg-[#132E5A] dark:hover:bg-sky-500 text-white text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isIngesting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Layers className="w-4 h-4" />}
                <span>{updatingDocId ? 'Guardar Nueva Versión' : 'Extraer Artículos e Indexar'}</span>
              </button>
            </form>

            {/* Listado de documentos indexados + visor de artículos */}
            <div className="lg:col-span-7 space-y-3">
              {documents.length === 0 ? (
                <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1426] text-center space-y-2">
                  <BookOpen className="w-8 h-8 mx-auto text-slate-400" />
                  <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    Sin documentos indexados en memoria documental
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    Sube archivos PDF, Word o textos legales oficiales para construir tu base RAG propia con extracción de artículos, control de versiones y embeddings semánticos.
                  </p>
                </div>
              ) : (
                documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1426] space-y-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h4 className="text-sm font-semibold text-[#0B1E3D] dark:text-white truncate">
                          {doc.titulo}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                          {doc.tipoDocumental} · {doc.numeroNorma} · {doc.materia} · v{doc.versionActual} · {VALIDITY_LABELS[doc.estadoVigencia]}
                        </p>
                        <p className="text-[11px] text-slate-400 dark:text-slate-500 font-mono-tabular">
                          {doc.articulos.length} artículos detectados · {doc.fragmentosCount} fragmentos · SHA256: {doc.hashSha256.slice(0, 12)}...
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedDocPreview(selectedDocPreview?.id === doc.id ? null : doc)
                          }
                          className="px-2.5 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                        >
                          {selectedDocPreview?.id === doc.id ? 'Ocultar' : 'Inspeccionar'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setUpdatingDocId(doc.id);
                            setTitulo(doc.titulo);
                            setTipoDocumental(doc.tipoDocumental);
                            setDocMateria(doc.materia);
                            setNumeroNorma(doc.numeroNorma);
                            setOrganoEmisor(doc.organoEmisor);
                            setEstadoVigencia(doc.estadoVigencia);
                          }}
                          className="p-1.5 rounded-md text-slate-500 hover:text-[#0B1E3D] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="Actualizar versión del documento"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDoc(doc.id)}
                          className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                          title="Eliminar documento"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {selectedDocPreview?.id === doc.id && (
                      <div className="pt-2.5 mt-2 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
                        <div className="flex flex-wrap gap-3 text-slate-600 dark:text-slate-300">
                          <span>Órgano: {doc.organoEmisor}</span>
                          <span>Fecha: {doc.fechaEmision}</span>
                          {doc.relacionesNormativas.length > 0 && (
                            <span>Relaciones: {doc.relacionesNormativas.join(', ')}</span>
                          )}
                        </div>
                        {doc.articulos.length > 0 ? (
                          <div className="max-h-48 overflow-y-auto lexia-scroll space-y-1.5 pr-1">
                            {doc.articulos.slice(0, 20).map((art) => (
                              <div
                                key={art.id}
                                className="p-2 rounded bg-slate-50 dark:bg-[#070E1C] border border-slate-200/70 dark:border-slate-800"
                              >
                                <p className="font-semibold text-[#0B1E3D] dark:text-sky-300 font-mono-tabular">
                                  {art.numeroArticulo} — {art.capituloTitulo}
                                </p>
                                <p className="text-slate-700 dark:text-slate-300 mt-0.5 line-clamp-3">
                                  {art.texto}
                                </p>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-slate-500 dark:text-slate-400">
                            Indexado por fragmentos continuos ({doc.fragmentosCount} bloques).
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'fuentes' && (
          <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {sources.map((src) => (
              <div
                key={src.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1426] flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-display text-sm font-semibold text-[#0B1E3D] dark:text-white">
                      {src.nombre}
                    </h4>
                    <span className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 shrink-0">
                      {src.sigla}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {src.descripcion}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <span className="text-slate-400 dark:text-slate-500 font-mono-tabular truncate max-w-[240px]">
                    {src.urlBase}
                  </span>
                  <a
                    href={src.urlBase}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#0B1E3D] dark:text-sky-400 hover:underline shrink-0"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Abrir portal</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
