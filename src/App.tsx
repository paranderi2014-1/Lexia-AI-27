import React, { useCallback, useEffect, useState } from 'react';
import {
  Briefcase,
  Cpu,
  Database,
  FilePenLine,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  Scale,
  Search,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CaseFile,
  Conversation,
  IntelligenceMode,
  KnowledgeDocument,
  LegalBranch,
  OfficialSource,
  SystemStatus,
} from './types';
import { ChatWorkspace } from './components/ChatWorkspace';
import { KnowledgeRagWorkspace } from './components/KnowledgeRagWorkspace';
import { DraftingStudioWorkspace } from './components/DraftingStudioWorkspace';
import { CasesWorkspace } from './components/CasesWorkspace';
import { ArchitectureSettingsWorkspace } from './components/ArchitectureSettingsWorkspace';

type ActiveModule = 'asistente' | 'conocimiento' | 'redaccion' | 'expedientes' | 'arquitectura';

export default function App() {
  // Tema claro/oscuro con persistencia en localStorage
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('lexia_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem('lexia_theme', theme);
  }, [theme]);

  const [activeModule, setActiveModule] = useState<ActiveModule>('asistente');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Estado global de datos reales del servidor
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [sources, setSources] = useState<OfficialSource[]>([]);
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [cases, setCases] = useState<CaseFile[]>([]);

  // Estado operativo del chat híbrido
  const [activeConversationId, setActiveConversationId] = useState<string>('');
  const [historyFilter, setHistoryFilter] = useState('');
  const [mode, setMode] = useState<IntelligenceMode>('juridico');
  const [materia, setMateria] = useState<LegalBranch>('Todas las materias');
  const [selectedModel, setSelectedModel] = useState('gemini-4-hydrogen');
  const [reasoningDepth, setReasoningDepth] = useState<'low' | 'medium' | 'high'>('medium');
  const [deepResearch, setDeepResearch] = useState(false);
  const [useGoogleSearch, setUseGoogleSearch] = useState(true);
  const [activeCaseId, setActiveCaseId] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // Semilla para pasar respuestas del chat al editor de borradores
  const [draftSeed, setDraftSeed] = useState<{ title: string; content: string } | null>(null);

  const refreshAll = useCallback(async () => {
    try {
      const [stRes, srcRes, docRes, convRes, caseRes] = await Promise.all([
        fetch('/api/status'),
        fetch('/api/sources'),
        fetch('/api/documents'),
        fetch('/api/conversations'),
        fetch('/api/cases'),
      ]);
      const [st, src, doc, conv, cs] = await Promise.all([
        stRes.json(),
        srcRes.json(),
        docRes.json(),
        convRes.json(),
        caseRes.json(),
      ]);
      setStatus(st);
      setSources(src.fuentes || []);
      setDocuments(doc.documentos || []);
      setConversations(conv.conversaciones || []);
      setCases(cs.expedientes || []);
    } catch {
      // Error de red inicial manejado por controles
    }
  }, []);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) || null;

  const handleNewConversation = () => {
    setActiveConversationId('');
    setChatError(null);
    setActiveModule('asistente');
    setMobileSidebarOpen(false);
  };

  const handleSelectConversation = (conv: Conversation) => {
    setActiveConversationId(conv.id);
    setMode(conv.modo);
    setMateria(conv.materia);
    setActiveCaseId(conv.expedienteId || '');
    setActiveModule('asistente');
    setMobileSidebarOpen(false);
  };

  const handleDeleteConversation = async (id: string) => {
    await fetch(`/api/conversations/${id}`, { method: 'DELETE' });
    if (activeConversationId === id) {
      setActiveConversationId('');
    }
    setConversations((prev) => prev.filter((c) => c.id !== id));
  };

  const handleSendMessage = async (payload: {
    text: string;
    attachments: Array<{
      nombre: string;
      mimeType: string;
      base64Data: string;
      sizeBytes: number;
    }>;
  }) => {
    setIsSending(true);
    setChatError(null);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId: activeConversationId || undefined,
          message: payload.text,
          mode,
          materia,
          modelId: selectedModel,
          reasoningDepth,
          deepResearch,
          useGoogleSearch,
          expedienteId: activeCaseId || undefined,
          attachments: payload.attachments,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Error al procesar la consulta');
      }
      const updatedConv: Conversation = data.conversation;
      setConversations((prev) => {
        const exists = prev.some((c) => c.id === updatedConv.id);
        return exists
          ? prev.map((c) => (c.id === updatedConv.id ? updatedConv : c))
          : [updatedConv, ...prev];
      });
      setActiveConversationId(updatedConv.id);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Error inesperado de comunicación');
    } finally {
      setIsSending(false);
    }
  };

  const handleSendToDraft = (content: string, titleHint: string) => {
    setDraftSeed({ title: titleHint, content });
    setActiveModule('redaccion');
  };

  const filteredConversations = conversations.filter((c) =>
    c.titulo.toLowerCase().includes(historyFilter.toLowerCase())
  );

  const navItems: Array<{ id: ActiveModule; label: string; icon: React.ReactNode }> = [
    { id: 'asistente', label: 'Asistente', icon: <MessageSquare className="w-3.5 h-3.5" /> },
    { id: 'conocimiento', label: 'Búsqueda y RAG', icon: <Database className="w-3.5 h-3.5" /> },
    { id: 'redaccion', label: 'Redacción', icon: <FilePenLine className="w-3.5 h-3.5" /> },
    { id: 'expedientes', label: 'Expedientes', icon: <Briefcase className="w-3.5 h-3.5" /> },
    { id: 'arquitectura', label: 'Modelos', icon: <Cpu className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="h-dvh w-screen overflow-hidden flex flex-col bg-white dark:bg-[#060D1A] text-slate-900 dark:text-slate-100 transition-colors duration-300">
      {/* Barra superior compacta (3 zonas limpias) */}
      <header className="h-14 shrink-0 px-3 sm:px-5 border-b border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1426] flex items-center justify-between gap-4 z-30">
        {/* Zona 1: Marca LEXIA AI */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen((v) => !v)}
            className="md:hidden p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            aria-label="Abrir historial"
          >
            {mobileSidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
          <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
            <span className="w-7 h-7 rounded-lg bg-[#0B1E3D] dark:bg-sky-600 text-white flex items-center justify-center">
              <Scale className="w-4 h-4" />
            </span>
            <span className="font-display text-base font-bold tracking-tight text-[#0B1E3D] dark:text-white">
              LEXIA AI
            </span>
          </div>
        </div>

        {/* Zona 2: Navegación de módulos en una sola línea */}
        <nav className="hidden md:flex items-center gap-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveModule(item.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                activeModule === item.id
                  ? 'bg-[#0B1E3D] dark:bg-sky-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        {/* Zona 3: Acción de tema Claro / Oscuro */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F1C34] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            aria-label="Cambiar modo claro u oscuro"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-[#0B1E3D]" />}
            <span>{theme === 'dark' ? 'Modo Claro' : 'Modo Oscuro'}</span>
          </button>
        </div>
      </header>

      {/* Navegación móvil compacta */}
      <nav className="md:hidden shrink-0 px-2 py-1.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#081020] flex items-center gap-1 overflow-x-auto">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveModule(item.id)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
              activeModule === item.id
                ? 'bg-[#0B1E3D] dark:bg-sky-600 text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      {/* Cuerpo principal 100% altura sin scroll global */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        {/* Barra lateral de memoria conversacional */}
        <aside
          className={`${
            mobileSidebarOpen ? 'flex absolute inset-y-0 left-0 z-30 shadow-xl' : 'hidden md:flex'
          } w-68 shrink-0 h-full flex-col border-r border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#091120] transition-colors duration-300`}
        >
          <div className="shrink-0 p-3 space-y-2 border-b border-slate-200 dark:border-slate-800/80">
            <button
              type="button"
              onClick={handleNewConversation}
              className="w-full h-9 rounded-lg bg-[#0B1E3D] dark:bg-sky-600 hover:bg-[#132E5A] dark:hover:bg-sky-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Nueva Consulta</span>
            </button>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={historyFilter}
                onChange={(e) => setHistoryFilter(e.target.value)}
                placeholder="Filtrar historial..."
                className="w-full h-8 pl-8 pr-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070E1C] text-xs text-slate-800 dark:text-slate-100 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto lexia-scroll p-2 space-y-1">
            {filteredConversations.length === 0 ? (
              <p className="px-2 py-4 text-xs text-slate-400 dark:text-slate-500 text-center">
                Sin conversaciones registradas
              </p>
            ) : (
              filteredConversations.map((c) => (
                <div
                  key={c.id}
                  onClick={() => handleSelectConversation(c)}
                  className={`group p-2.5 rounded-lg cursor-pointer flex items-start justify-between gap-2 transition-colors ${
                    activeConversationId === c.id && activeModule === 'asistente'
                      ? 'bg-slate-100 dark:bg-[#122240] text-[#0B1E3D] dark:text-white'
                      : 'hover:bg-slate-50 dark:hover:bg-[#0E1930] text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium truncate">{c.titulo}</p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 font-mono-tabular truncate">
                      {c.modo === 'juridico' ? 'Jurídico' : 'General'} · {c.mensajes.length} msgs
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteConversation(c.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-600 transition-opacity shrink-0"
                    aria-label="Eliminar conversación"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>

          {/* Resumen compacto de memoria documental y trabajo */}
          <div className="shrink-0 p-3 border-t border-slate-200 dark:border-slate-800/80 text-[11px] text-slate-500 dark:text-slate-400 space-y-1 font-mono-tabular">
            <div className="flex items-center justify-between">
              <span>Corpus RAG:</span>
              <span className="text-slate-800 dark:text-slate-200 font-medium">
                {documents.length} docs
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Expedientes:</span>
              <span className="text-slate-800 dark:text-slate-200 font-medium">
                {cases.length} causas
              </span>
            </div>
          </div>
        </aside>

        {/* Área activa de trabajo */}
        <main className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
          {activeModule === 'asistente' && (
            <ChatWorkspace
              theme={theme}
              activeConversation={activeConversation}
              mode={mode}
              onModeChange={setMode}
              materia={materia}
              onMateriaChange={setMateria}
              selectedModel={selectedModel}
              deepResearch={deepResearch}
              onDeepResearchChange={setDeepResearch}
              useGoogleSearch={useGoogleSearch}
              onUseGoogleSearchChange={setUseGoogleSearch}
              cases={cases}
              activeCaseId={activeCaseId}
              onActiveCaseChange={setActiveCaseId}
              onSendMessage={handleSendMessage}
              isSending={isSending}
              errorMsg={chatError}
              onDismissError={() => setChatError(null)}
              onSendToDraft={handleSendToDraft}
            />
          )}

          {activeModule === 'conocimiento' && (
            <KnowledgeRagWorkspace
              theme={theme}
              sources={sources}
              documents={documents}
              onRefreshDocuments={refreshAll}
            />
          )}

          {activeModule === 'redaccion' && (
            <DraftingStudioWorkspace
              theme={theme}
              cases={cases}
              selectedModel={selectedModel}
              incomingDraftSeed={draftSeed}
              onClearSeed={() => setDraftSeed(null)}
            />
          )}

          {activeModule === 'expedientes' && (
            <CasesWorkspace
              theme={theme}
              cases={cases}
              activeCaseId={activeCaseId}
              onActivateCaseInChat={(id) => {
                setActiveCaseId(id);
                setMode('juridico');
                setActiveModule('asistente');
              }}
              onRefreshCases={refreshAll}
            />
          )}

          {activeModule === 'arquitectura' && (
            <ArchitectureSettingsWorkspace
              theme={theme}
              status={status}
              selectedModel={selectedModel}
              onSelectModel={setSelectedModel}
              reasoningDepth={reasoningDepth}
              onSelectReasoningDepth={setReasoningDepth}
            />
          )}
        </main>
      </div>
    </div>
  );
}
