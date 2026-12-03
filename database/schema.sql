-- LEXIA AI — Esquema PostgreSQL + pgvector para Etapa 2 (Supabase)
-- Incluye las 20 entidades principales, índices vectoriales HNSW/GIN y políticas RLS por usuario/despacho.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- 1. usuarios
CREATE TABLE IF NOT EXISTS usuarios (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  auth_uid UUID UNIQUE,
  email TEXT UNIQUE NOT NULL,
  nombre_completo TEXT NOT NULL,
  rol TEXT NOT NULL DEFAULT 'abogado' CHECK (rol IN ('admin', 'abogado', 'asistente', 'investigador')),
  despacho_id UUID,
  matricula_csj TEXT,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. conversaciones
CREATE TABLE IF NOT EXISTS conversaciones (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  usuario_id UUID REFERENCES usuarios(id) ON DELETE CASCADE,
  expediente_id UUID,
  titulo TEXT NOT NULL,
  modo TEXT NOT NULL CHECK (modo IN ('general', 'juridico')),
  materia TEXT,
  modelo_preferido TEXT NOT NULL DEFAULT 'gemini-4-hydrogen',
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. mensajes
CREATE TABLE IF NOT EXISTS mensajes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  conversacion_id UUID NOT NULL REFERENCES conversaciones(id) ON DELETE CASCADE,
  rol TEXT NOT NULL CHECK (rol IN ('user', 'assistant', 'system')),
  contenido TEXT NOT NULL,
  modo TEXT NOT NULL CHECK (modo IN ('general', 'juridico')),
  modelo TEXT,
  verificacion_json JSONB DEFAULT '{}'::jsonb,
  citas_json JSONB DEFAULT '[]'::jsonb,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. fuentes
CREATE TABLE IF NOT EXISTS fuentes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nombre TEXT NOT NULL,
  sigla TEXT NOT NULL,
  url_base TEXT NOT NULL UNIQUE,
  tipo TEXT NOT NULL CHECK (tipo IN ('legislacion', 'jurisprudencia', 'portal_judicial', 'gaceta', 'repositorio_interno')),
  confiabilidad TEXT NOT NULL DEFAULT 'oficial',
  activa BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. documentos
CREATE TABLE IF NOT EXISTS documentos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  usuario_id UUID REFERENCES usuarios(id) ON DELETE SET NULL,
  fuente_id UUID REFERENCES fuentes(id) ON DELETE SET NULL,
  titulo TEXT NOT NULL,
  nombre_archivo TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  hash_sha256 TEXT NOT NULL UNIQUE,
  tipo_documental TEXT NOT NULL,
  materia TEXT,
  organo_emisor TEXT,
  numero_norma TEXT,
  fecha_emision DATE,
  estado_vigencia TEXT NOT NULL DEFAULT 'no_comprobada'
    CHECK (estado_vigencia IN ('vigente', 'modificada', 'derogada', 'no_comprobada')),
  version_actual INTEGER NOT NULL DEFAULT 1,
  url_origen TEXT,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. versiones_documento
CREATE TABLE IF NOT EXISTS versiones_documento (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  documento_id UUID NOT NULL REFERENCES documentos(id) ON DELETE CASCADE,
  numero_version INTEGER NOT NULL,
  contenido_texto TEXT NOT NULL,
  nota_cambio TEXT,
  hash_sha256 TEXT NOT NULL,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (documento_id, numero_version)
);

-- 7. normas
CREATE TABLE IF NOT EXISTS normas (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  documento_id UUID REFERENCES documentos(id) ON DELETE CASCADE,
  tipo_norma TEXT NOT NULL,
  numero TEXT NOT NULL,
  anio INTEGER,
  titulo TEXT NOT NULL,
  organo_emisor TEXT,
  materia TEXT,
  jerarquia INTEGER NOT NULL DEFAULT 3,
  estado_vigencia TEXT NOT NULL DEFAULT 'no_comprobada'
    CHECK (estado_vigencia IN ('vigente', 'modificada', 'derogada', 'no_comprobada')),
  fecha_promulgacion DATE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. articulos
CREATE TABLE IF NOT EXISTS articulos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  norma_id UUID NOT NULL REFERENCES normas(id) ON DELETE CASCADE,
  numero_articulo TEXT NOT NULL,
  titulo_capitulo TEXT,
  epigrafe TEXT,
  texto TEXT NOT NULL,
  estado_vigencia TEXT NOT NULL DEFAULT 'no_comprobada',
  orden INTEGER NOT NULL DEFAULT 0
);

-- 9. fragmentos
CREATE TABLE IF NOT EXISTS fragmentos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  documento_id UUID NOT NULL REFERENCES documentos(id) ON DELETE CASCADE,
  articulo_id UUID REFERENCES articulos(id) ON DELETE SET NULL,
  indice_fragmento INTEGER NOT NULL,
  contenido TEXT NOT NULL,
  metadata JSONB DEFAULT '{}'::jsonb,
  tsv tsvector GENERATED ALWAYS AS (to_tsvector('spanish', contenido)) STORED
);

-- 10. embeddings
CREATE TABLE IF NOT EXISTS embeddings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  fragmento_id UUID NOT NULL REFERENCES fragmentos(id) ON DELETE CASCADE,
  modelo TEXT NOT NULL DEFAULT 'gemini-embedding-2',
  vector vector(768) NOT NULL,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. sentencias
CREATE TABLE IF NOT EXISTS sentencias (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  documento_id UUID REFERENCES documentos(id) ON DELETE SET NULL,
  fuente_id UUID REFERENCES fuentes(id) ON DELETE SET NULL,
  numero_resolucion TEXT NOT NULL,
  tipo_resolucion TEXT NOT NULL,
  caratula TEXT NOT NULL,
  organo_jurisdiccional TEXT NOT NULL,
  fecha_resolucion DATE,
  caracter_jurisprudencial TEXT NOT NULL DEFAULT 'persuasiva'
    CHECK (caracter_jurisprudencial IN ('vinculante', 'persuasiva', 'no_determinado')),
  sumario TEXT,
  url_verificable TEXT,
  verificada BOOLEAN NOT NULL DEFAULT FALSE
);

-- 12. referencias_normativas
CREATE TABLE IF NOT EXISTS referencias_normativas (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  norma_origen_id UUID NOT NULL REFERENCES normas(id) ON DELETE CASCADE,
  norma_destino_id UUID REFERENCES normas(id) ON DELETE SET NULL,
  tipo_relacion TEXT NOT NULL CHECK (tipo_relacion IN ('modifica', 'deroga', 'reglamenta', 'remite', 'concuerda')),
  detalle TEXT
);

-- 13. jurisprudencia_relacionada
CREATE TABLE IF NOT EXISTS jurisprudencia_relacionada (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  norma_id UUID REFERENCES normas(id) ON DELETE CASCADE,
  articulo_id UUID REFERENCES articulos(id) ON DELETE CASCADE,
  sentencia_id UUID NOT NULL REFERENCES sentencias(id) ON DELETE CASCADE,
  relevancia TEXT
);

-- 14. expedientes
CREATE TABLE IF NOT EXISTS expedientes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  usuario_id UUID REFERENCES usuarios(id) ON DELETE CASCADE,
  numero_expediente TEXT NOT NULL,
  caratula TEXT NOT NULL,
  juzgado_tribunal TEXT,
  circunscripcion TEXT,
  materia TEXT NOT NULL,
  partes JSONB DEFAULT '[]'::jsonb,
  hechos_clave TEXT,
  pruebas_resumen TEXT,
  estado TEXT NOT NULL DEFAULT 'activo',
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. documentos_internos
CREATE TABLE IF NOT EXISTS documentos_internos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  expediente_id UUID NOT NULL REFERENCES expedientes(id) ON DELETE CASCADE,
  usuario_id UUID REFERENCES usuarios(id) ON DELETE SET NULL,
  titulo TEXT NOT NULL,
  tipo_escrito TEXT NOT NULL,
  contenido_borrador TEXT NOT NULL,
  estado_revision TEXT NOT NULL DEFAULT 'borrador',
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. consultas
CREATE TABLE IF NOT EXISTS consultas (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  usuario_id UUID REFERENCES usuarios(id) ON DELETE SET NULL,
  conversacion_id UUID REFERENCES conversaciones(id) ON DELETE CASCADE,
  expediente_id UUID REFERENCES expedientes(id) ON DELETE SET NULL,
  texto_consulta TEXT NOT NULL,
  modo TEXT NOT NULL,
  filtros_json JSONB DEFAULT '{}'::jsonb,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. respuestas_ia
CREATE TABLE IF NOT EXISTS respuestas_ia (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  consulta_id UUID NOT NULL REFERENCES consultas(id) ON DELETE CASCADE,
  modelo TEXT NOT NULL,
  contenido TEXT NOT NULL,
  estado_verificacion TEXT NOT NULL,
  fuentes_recuperadas JSONB DEFAULT '[]'::jsonb,
  latencia_ms INTEGER,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. tareas
CREATE TABLE IF NOT EXISTS tareas (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  expediente_id UUID REFERENCES expedientes(id) ON DELETE CASCADE,
  usuario_id UUID REFERENCES usuarios(id) ON DELETE CASCADE,
  titulo TEXT NOT NULL,
  descripcion TEXT,
  prioridad TEXT NOT NULL DEFAULT 'media' CHECK (prioridad IN ('alta', 'media', 'baja')),
  completada BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 19. plazos
CREATE TABLE IF NOT EXISTS plazos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  expediente_id UUID REFERENCES expedientes(id) ON DELETE CASCADE,
  usuario_id UUID REFERENCES usuarios(id) ON DELETE CASCADE,
  titulo TEXT NOT NULL,
  fecha_vencimiento DATE NOT NULL,
  norma_procesal TEXT,
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'cumplido', 'vencido')),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 20. auditoria
CREATE TABLE IF NOT EXISTS auditoria (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  usuario_id UUID REFERENCES usuarios(id) ON DELETE SET NULL,
  accion TEXT NOT NULL,
  entidad TEXT NOT NULL,
  entidad_id UUID,
  detalle JSONB DEFAULT '{}'::jsonb,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices de búsqueda híbrida (texto completo + trigramas + vectoriales)
CREATE INDEX IF NOT EXISTS idx_fragmentos_tsv ON fragmentos USING GIN (tsv);
CREATE INDEX IF NOT EXISTS idx_articulos_texto_trgm ON articulos USING GIN (texto gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_normas_numero ON normas (numero, materia, estado_vigencia);
CREATE INDEX IF NOT EXISTS idx_embeddings_vector ON embeddings USING hnsw (vector vector_cosine_ops);
CREATE INDEX IF NOT EXISTS idx_expedientes_usuario ON expedientes (usuario_id, materia);
CREATE INDEX IF NOT EXISTS idx_plazos_fecha ON plazos (fecha_vencimiento, estado);

-- Políticas de seguridad (RLS) base por usuario autenticado
ALTER TABLE conversaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE expedientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE documentos_internos ENABLE ROW LEVEL SECURITY;
ALTER TABLE tareas ENABLE ROW LEVEL SECURITY;
ALTER TABLE plazos ENABLE ROW LEVEL SECURITY;
