import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type {
  AuditEntry,
  CaseFile,
  Conversation,
  DocumentChunk,
  KnowledgeDocument,
  LegalDraft,
  OfficialSource,
} from '../types.ts';

interface DatabaseState {
  fuentes: OfficialSource[];
  documentos: KnowledgeDocument[];
  fragmentos: DocumentChunk[];
  conversaciones: Conversation[];
  expedientes: CaseFile[];
  borradores: LegalDraft[];
  auditoria: AuditEntry[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'lexia_store.json');

const OFFICIAL_SOURCES: OfficialSource[] = [
  {
    id: 'src-bacn',
    nombre: 'Biblioteca y Archivo Central del Congreso Nacional',
    sigla: 'BACN',
    urlBase: 'https://www.bacn.gov.py/leyes-paraguayas',
    tipo: 'legislacion',
    descripcion: 'Repositorio oficial de leyes sancionadas y promulgadas de la República del Paraguay.',
    activa: true,
  },
  {
    id: 'src-csj-leg',
    nombre: 'Corte Suprema de Justicia — Legislación',
    sigla: 'CSJ Legislación',
    urlBase: 'https://www.csj.gov.py/legislacion/',
    tipo: 'legislacion',
    descripcion: 'Compilación normativa y acordadas del Poder Judicial paraguayo.',
    activa: true,
  },
  {
    id: 'src-csj-jur',
    nombre: 'Corte Suprema de Justicia — Jurisprudencia',
    sigla: 'CSJ Jurisprudencia',
    urlBase: 'https://www.csj.gov.py/jurisprudencia/',
    tipo: 'jurisprudencia',
    descripcion: 'Base de Acuerdos y Sentencias de las Salas Constitucional, Civil y Penal de la CSJ.',
    activa: true,
  },
  {
    id: 'src-pj',
    nombre: 'Poder Judicial de la República del Paraguay',
    sigla: 'Poder Judicial',
    urlBase: 'https://www.pj.gov.py/',
    tipo: 'portal_judicial',
    descripcion: 'Portal institucional del Poder Judicial, circunscripciones y servicios.',
    activa: true,
  },
  {
    id: 'src-csj-gestion',
    nombre: 'Gestión Jurisdiccional CSJ',
    sigla: 'Gestión CSJ',
    urlBase: 'https://www.csj.gov.py/gestion/',
    tipo: 'portal_judicial',
    descripcion: 'Sistema de gestión de causas y estadísticas jurisdiccionales.',
    activa: true,
  },
  {
    id: 'src-csj-portal',
    nombre: 'Portal Electrónico CSJ',
    sigla: 'Portal CSJ',
    urlBase: 'https://www.csj.gov.py/portal',
    tipo: 'portal_judicial',
    descripcion: 'Acceso centralizado a trámites electrónicos y servicios judiciales.',
    activa: true,
  },
  {
    id: 'src-csj-ingresos',
    nombre: 'Ingresos Judiciales CSJ',
    sigla: 'Ingresos Judiciales',
    urlBase: 'https://apps.csj.gov.py/ingresos-judiciales',
    tipo: 'portal_judicial',
    descripcion: 'Liquidación y pago de tasas judiciales y aranceles.',
    activa: true,
  },
  {
    id: 'src-gaceta',
    nombre: 'Gaceta Oficial de la República del Paraguay',
    sigla: 'Gaceta Oficial',
    urlBase: 'https://www.gacetaoficial.gov.py/',
    tipo: 'gaceta',
    descripcion: 'Publicación oficial de leyes, decretos del Poder Ejecutivo y actos normativos.',
    activa: true,
  },
];

function createDefaultState(): DatabaseState {
  return {
    fuentes: OFFICIAL_SOURCES,
    documentos: [],
    fragmentos: [],
    conversaciones: [],
    expedientes: [],
    borradores: [],
    auditoria: [
      {
        id: crypto.randomUUID(),
        accion: 'INICIALIZACION_SISTEMA',
        entidad: 'sistema',
        detalle: 'Base de conocimiento y registro oficial de fuentes paraguayas inicializados sin datos ficticios.',
        fecha: new Date().toISOString(),
      },
    ],
  };
}

class LexiaStore {
  private state: DatabaseState;

  constructor() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_PATH)) {
      try {
        const raw = fs.readFileSync(DB_PATH, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<DatabaseState>;
        this.state = {
          fuentes: parsed.fuentes?.length ? parsed.fuentes : OFFICIAL_SOURCES,
          documentos: parsed.documentos ?? [],
          fragmentos: parsed.fragmentos ?? [],
          conversaciones: parsed.conversaciones ?? [],
          expedientes: parsed.expedientes ?? [],
          borradores: parsed.borradores ?? [],
          auditoria: parsed.auditoria ?? [],
        };
      } catch {
        this.state = createDefaultState();
        this.persist();
      }
    } else {
      this.state = createDefaultState();
      this.persist();
    }
  }

  private persist(): void {
    fs.writeFileSync(DB_PATH, JSON.stringify(this.state, null, 2), 'utf-8');
  }

  public logAudit(accion: string, entidad: string, detalle: string): void {
    this.state.auditoria.unshift({
      id: crypto.randomUUID(),
      accion,
      entidad,
      detalle,
      fecha: new Date().toISOString(),
    });
    if (this.state.auditoria.length > 250) {
      this.state.auditoria = this.state.auditoria.slice(0, 250);
    }
    this.persist();
  }

  public getSources(): OfficialSource[] {
    return this.state.fuentes;
  }

  public getDocuments(): KnowledgeDocument[] {
    return this.state.documentos;
  }

  public getDocumentById(id: string): KnowledgeDocument | undefined {
    return this.state.documentos.find((d) => d.id === id);
  }

  public findDocumentByHash(hashSha256: string): KnowledgeDocument | undefined {
    return this.state.documentos.find((d) => d.hashSha256 === hashSha256);
  }

  public saveDocument(doc: KnowledgeDocument, chunks: DocumentChunk[]): void {
    const existingIndex = this.state.documentos.findIndex((d) => d.id === doc.id);
    if (existingIndex >= 0) {
      this.state.documentos[existingIndex] = doc;
      this.state.fragmentos = this.state.fragmentos.filter((c) => c.documentoId !== doc.id);
    } else {
      this.state.documentos.unshift(doc);
    }
    this.state.fragmentos.push(...chunks);
    this.persist();
  }

  public deleteDocument(id: string): boolean {
    const before = this.state.documentos.length;
    this.state.documentos = this.state.documentos.filter((d) => d.id !== id);
    this.state.fragmentos = this.state.fragmentos.filter((c) => c.documentoId !== id);
    if (this.state.documentos.length !== before) {
      this.logAudit('ELIMINAR_DOCUMENTO', 'documentos', `Documento ${id} eliminado de la memoria documental.`);
      this.persist();
      return true;
    }
    return false;
  }

  public getChunks(): DocumentChunk[] {
    return this.state.fragmentos;
  }

  public getConversations(): Conversation[] {
    return this.state.conversaciones;
  }

  public getConversationById(id: string): Conversation | undefined {
    return this.state.conversaciones.find((c) => c.id === id);
  }

  public saveConversation(conv: Conversation): void {
    const idx = this.state.conversaciones.findIndex((c) => c.id === conv.id);
    if (idx >= 0) {
      this.state.conversaciones[idx] = conv;
    } else {
      this.state.conversaciones.unshift(conv);
    }
    this.persist();
  }

  public deleteConversation(id: string): boolean {
    const before = this.state.conversaciones.length;
    this.state.conversaciones = this.state.conversaciones.filter((c) => c.id !== id);
    if (this.state.conversaciones.length !== before) {
      this.logAudit('ELIMINAR_CONVERSACION', 'conversaciones', `Conversación ${id} eliminada.`);
      this.persist();
      return true;
    }
    return false;
  }

  public getCases(): CaseFile[] {
    return this.state.expedientes;
  }

  public getCaseById(id: string): CaseFile | undefined {
    return this.state.expedientes.find((e) => e.id === id);
  }

  public saveCase(caseFile: CaseFile): void {
    const idx = this.state.expedientes.findIndex((e) => e.id === caseFile.id);
    if (idx >= 0) {
      this.state.expedientes[idx] = caseFile;
    } else {
      this.state.expedientes.unshift(caseFile);
    }
    this.persist();
  }

  public deleteCase(id: string): boolean {
    const before = this.state.expedientes.length;
    this.state.expedientes = this.state.expedientes.filter((e) => e.id !== id);
    if (this.state.expedientes.length !== before) {
      this.logAudit('ELIMINAR_EXPEDIENTE', 'expedientes', `Expediente ${id} eliminado.`);
      this.persist();
      return true;
    }
    return false;
  }

  public getDrafts(): LegalDraft[] {
    return this.state.borradores;
  }

  public saveDraft(draft: LegalDraft): void {
    const idx = this.state.borradores.findIndex((b) => b.id === draft.id);
    if (idx >= 0) {
      this.state.borradores[idx] = draft;
    } else {
      this.state.borradores.unshift(draft);
    }
    this.persist();
  }

  public deleteDraft(id: string): boolean {
    const before = this.state.borradores.length;
    this.state.borradores = this.state.borradores.filter((b) => b.id !== id);
    if (this.state.borradores.length !== before) {
      this.persist();
      return true;
    }
    return false;
  }

  public getAuditLog(): AuditEntry[] {
    return this.state.auditoria;
  }
}

export const store = new LexiaStore();
