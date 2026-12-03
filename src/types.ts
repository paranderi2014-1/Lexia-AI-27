export type IntelligenceMode = 'general' | 'juridico';

export type LegalBranch =
  | 'Todas las materias'
  | 'Derecho Constitucional'
  | 'Derecho Civil'
  | 'Derecho Procesal Civil'
  | 'Derecho Comercial'
  | 'Derecho Penal'
  | 'Derecho Procesal Penal'
  | 'Derecho Laboral'
  | 'Derecho Administrativo'
  | 'Derecho Contencioso Administrativo'
  | 'Derecho Tributario'
  | 'Derecho Electoral'
  | 'Derecho de la Niñez y Adolescencia';

export const LEGAL_BRANCHES: LegalBranch[] = [
  'Todas las materias',
  'Derecho Constitucional',
  'Derecho Civil',
  'Derecho Procesal Civil',
  'Derecho Comercial',
  'Derecho Penal',
  'Derecho Procesal Penal',
  'Derecho Laboral',
  'Derecho Administrativo',
  'Derecho Contencioso Administrativo',
  'Derecho Tributario',
  'Derecho Electoral',
  'Derecho de la Niñez y Adolescencia',
];

export type ValidityStatus =
  | 'vigente'
  | 'modificada'
  | 'derogada'
  | 'no_comprobada';

export type VerificationBadge =
  | 'Fuente verificada'
  | 'Fuente pendiente de verificación'
  | 'Vigencia no determinada'
  | 'Información insuficiente';

export interface OfficialSource {
  id: string;
  nombre: string;
  sigla: string;
  urlBase: string;
  tipo: 'legislacion' | 'jurisprudencia' | 'portal_judicial' | 'gaceta' | 'repositorio_interno';
  descripcion: string;
  activa: boolean;
}

export interface DocumentVersion {
  version: number;
  fecha: string;
  notaCambio: string;
  hashSha256: string;
  textoExtraido: string;
}

export interface ExtractedArticle {
  id: string;
  numeroArticulo: string;
  capituloTitulo: string;
  texto: string;
}

export interface KnowledgeDocument {
  id: string;
  titulo: string;
  nombreArchivo: string;
  mimeType: string;
  hashSha256: string;
  tipoDocumental: 'Ley' | 'Código' | 'Decreto' | 'Resolución' | 'Sentencia' | 'Gaceta Oficial' | 'Doctrina' | 'Expediente' | 'Contrato' | 'Otro';
  materia: LegalBranch;
  organoEmisor: string;
  numeroNorma: string;
  fechaEmision: string;
  estadoVigencia: ValidityStatus;
  fuenteId: string;
  urlOrigen?: string;
  jerarquiaNormativa: number;
  relacionesNormativas: string[];
  articulos: ExtractedArticle[];
  fragmentosCount: number;
  versionActual: number;
  versiones: DocumentVersion[];
  creadoEn: string;
  actualizadoEn: string;
}

export interface CitationItem {
  titulo: string;
  origen: 'repositorio_local' | 'busqueda_oficial' | 'referencia_textual';
  url?: string;
  normaOExpediente?: string;
  articulo?: string;
  vigencia: ValidityStatus;
  estadoVerificacion: VerificationBadge;
  caracterJurisprudencial?: 'vinculante' | 'persuasiva' | 'no_aplica';
  extracto?: string;
}

export interface VerificationReport {
  estadoGlobal: VerificationBadge;
  fuentesLocalesConsultadas: number;
  fuentesWebOficiales: number;
  citasVerificadas: number;
  citasPendientes: number;
  advertencias: string[];
  citas: CitationItem[];
}

export interface ChatMessage {
  id: string;
  rol: 'user' | 'assistant';
  contenido: string;
  modo: IntelligenceMode;
  modelo: string;
  materia?: LegalBranch;
  adjuntos?: Array<{ nombre: string; mimeType: string; sizeBytes: number }>;
  verificacion?: VerificationReport;
  creadoEn: string;
}

export interface Conversation {
  id: string;
  titulo: string;
  modo: IntelligenceMode;
  materia: LegalBranch;
  expedienteId?: string;
  modelo: string;
  mensajes: ChatMessage[];
  creadoEn: string;
  actualizadoEn: string;
}

export interface CaseDeadline {
  id: string;
  titulo: string;
  fechaVencimiento: string;
  normaProcesal: string;
  estado: 'pendiente' | 'cumplido' | 'vencido';
}

export interface CaseTask {
  id: string;
  titulo: string;
  prioridad: 'alta' | 'media' | 'baja';
  completada: boolean;
}

export interface CaseFile {
  id: string;
  numeroExpediente: string;
  caratula: string;
  juzgadoTribunal: string;
  circunscripcion: string;
  materia: LegalBranch;
  partes: string;
  hechosClave: string;
  pruebasResumen: string;
  estado: 'activo' | 'en_estudio' | 'archivado';
  plazos: CaseDeadline[];
  tareas: CaseTask[];
  borradoresIds: string[];
  creadoEn: string;
  actualizadoEn: string;
}

export interface LegalDraft {
  id: string;
  titulo: string;
  tipoEscrito: string;
  materia: LegalBranch;
  expedienteId?: string;
  contenido: string;
  estado: 'borrador_editable' | 'revisado';
  creadoEn: string;
  actualizadoEn: string;
}

export interface ProductivityTemplate {
  id: string;
  nombre: string;
  categoria: 'Litigación' | 'Contractual' | 'Consultoría' | 'Análisis y Expedientes';
  descripcion: string;
  instruccion: string;
}

export interface AuditEntry {
  id: string;
  accion: string;
  entidad: string;
  detalle: string;
  fecha: string;
}

export interface ModelConfig {
  id: string;
  nombre: string;
  proveedor: string;
  descripcion: string;
  nivelRazonamientoSoportado: boolean;
  soportaBusquedaOficial: boolean;
  soportaArchivos: boolean;
  activo: boolean;
}

export interface SystemStatus {
  ok: boolean;
  etapaActual: string;
  geminiConfigurado: boolean;
  supabaseConfigurado: boolean;
  modelos: ModelConfig[];
  estadisticas: {
    documentos: number;
    fragmentos: number;
    conversaciones: number;
    expedientes: number;
    borradores: number;
  };
}

export interface HybridSearchHitDTO {
  documentoId: string;
  titulo: string;
  numeroNorma: string;
  materia: LegalBranch;
  estadoVigencia: ValidityStatus;
  organoEmisor: string;
  jerarquiaNormativa: number;
  urlOrigen?: string;
  articuloRef?: string;
  extracto: string;
  score: number;
  lexicalScore: number;
  semanticScore: number;
  matchType: 'exacto' | 'semántico' | 'híbrido';
}
