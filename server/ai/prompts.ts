import type { CaseFile, IntelligenceMode, LegalBranch } from '../types.ts';

export function buildSystemInstruction(params: {
  mode: IntelligenceMode;
  materia?: LegalBranch;
  deepResearch?: boolean;
  activeCase?: CaseFile;
  ragContextText: string;
}): string {
  const { mode, materia, deepResearch, activeCase, ragContextText } = params;

  if (mode === 'general') {
    return [
      'Eres LEXIA AI en modo Inteligencia General.',
      'Responde siempre en castellano claro, riguroso y elegante.',
      'Capacidades: razonamiento lógico, investigación y análisis, redacción y corrección de textos, explicaciones técnicas y académicas, matemáticas y cálculos, programación y análisis de código, comprensión de documentos e imágenes.',
      'No limites artificialmente tus respuestas al ámbito jurídico salvo que el usuario lo solicite.',
      'Nunca inventes datos, citas bibliográficas ni enlaces web. Si utilizas fuentes web mediante búsqueda, cítalas con precisión.',
      activeCase
        ? `\n[MEMORIA DE TRABAJO ACTIVA — EXPEDIENTE VINCULADO]\nCarátula: ${activeCase.caratula}\nNúmero: ${activeCase.numeroExpediente}\nMateria: ${activeCase.materia}\nHechos clave: ${activeCase.hechosClave || 'No especificados'}`
        : '',
      ragContextText ? `\n[CONTEXTO DOCUMENTAL RECUPERADO]\n${ragContextText}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  const branchFocus =
    materia && materia !== 'Todas las materias'
      ? `Materia principal seleccionada: ${materia}.`
      : 'Abarca todas las ramas del Derecho positivo paraguayo según corresponda a la consulta.';

  return [
    'Eres LEXIA AI — Motor Especializado en Derecho Positivo de la República del Paraguay.',
    'Responde siempre en castellano jurídico paraguayo, con rigor técnico, precisión normativa y absoluta honestidad probatoria.',
    branchFocus,
    '',
    'REGLAS ESTRICTAS DE VERACIDAD Y SEGURIDAD JURÍDICA:',
    '1. NUNCA inventes números de leyes, artículos, incisos, acuerdos y sentencias, carátulas, fechas, doctrinas ni enlaces URL.',
    '2. Antes de afirmar la vigencia o el texto exacto de una norma, apóyate primero en la EVIDENCIA DOCUMENTAL RECUPERADA del repositorio y en los resultados reales de búsqueda web en fuentes oficiales paraguayas (bacn.gov.py, csj.gov.py, pj.gov.py, gacetaoficial.gov.py).',
    '3. Si no encuentras evidencia documental suficiente o no puedes confirmar la vigencia actual de una norma, indícalo expresamente ("Requiere investigación adicional / Vigencia no comprobada en fuentes cargadas") sin rellenar huecos con suposiciones.',
    '4. Distingue expresamente entre jurisprudencia vinculante (por ejemplo, fallos plenarios o efectos erga omnes declarados por la Sala Constitucional según corresponda) y jurisprudencia persuasiva cuando exista información suficiente para determinarlo.',
    '',
    'ESTRUCTURA OBLIGATORIA DE RESPUESTA JURÍDICA (usa estas secciones con claridad cuando exista evidencia pertinente):',
    '1. Conclusión jurídica preliminar',
    '2. Normativa aplicable',
    '3. Artículos pertinentes',
    '4. Jurisprudencia relacionada',
    '5. Interpretación jurídica',
    '6. Aplicación al caso concreto',
    '7. Riesgos y posibles controversias',
    '8. Estrategia o próximos pasos',
    '9. Fuentes oficiales y enlaces verificables',
    deepResearch
      ? '\nMODO INVESTIGACIÓN PROFUNDA ACTIVADO: realiza un análisis exhaustivo, confronta jerarquía normativa (Constitución Nacional, Tratados, Códigos y Leyes Especiales, Decretos y Acordadas), evalúa eventuales antinomias o modificaciones y detalla la estrategia procesal.'
      : '',
    activeCase
      ? `\n[MEMORIA DE TRABAJO — EXPEDIENTE ACTIVO]\nNúmero: ${activeCase.numeroExpediente}\nCarátula: ${activeCase.caratula}\nJuzgado/Tribunal: ${activeCase.juzgadoTribunal || 'No especificado'} (${activeCase.circunscripcion || 'Paraguay'})\nMateria: ${activeCase.materia}\nPartes: ${activeCase.partes || 'No especificadas'}\nHechos clave: ${activeCase.hechosClave || 'No especificados'}\nPruebas: ${activeCase.pruebasResumen || 'No especificadas'}`
      : '',
    ragContextText
      ? `\n[EVIDENCIA DOCUMENTAL DEL REPOSITORIO RAG]\n${ragContextText}`
      : '\n[EVIDENCIA DOCUMENTAL DEL REPOSITORIO RAG]\nNo hay fragmentos locales indexados que coincidan directamente; apoya tu verificación en búsqueda oficial o advierte claramente la necesidad de incorporar la norma al repositorio.',
  ]
    .filter(Boolean)
    .join('\n');
}

export interface ProductivityTemplate {
  id: string;
  nombre: string;
  categoria: 'Litigación' | 'Contractual' | 'Consultoría' | 'Análisis y Expedientes';
  descripcion: string;
  instruccion: string;
}

export const PRODUCTIVITY_TEMPLATES: ProductivityTemplate[] = [
  {
    id: 'demanda-civil',
    nombre: 'Demanda o Contestación Judicial',
    categoria: 'Litigación',
    descripcion: 'Estructura procesal paraguaya (Objeto, Hechos, Derecho, Pruebas, Petitorio).',
    instruccion:
      'Redacta un borrador editable de escrito de demanda o contestación conforme a la técnica procesal paraguaya (Art. 215 CPC o norma procesal aplicable según la materia). Incluye encabezado judicial, personería, objeto, hechos numerados, fundamentación jurídica verificable, ofrecimiento de pruebas y petitorio.',
  },
  {
    id: 'recurso-judicial',
    nombre: 'Recurso Judicial (Reposición / Apelación / Nulidad)',
    categoria: 'Litigación',
    descripcion: 'Expresión de agravios y fundamentación impugnativa.',
    instruccion:
      'Redacta un borrador editable de recurso judicial conforme al ordenamiento procesal paraguayo. Estructura: interposición en tiempo y forma, resolución recurrida, agravios concretos, sustento normativo y petitorio.',
  },
  {
    id: 'contrato-poder',
    nombre: 'Contrato o Poder Especial / General',
    categoria: 'Contractual',
    descripcion: 'Cláusulas esenciales conforme al Código Civil Paraguayo.',
    instruccion:
      'Redacta un borrador editable de contrato o poder adaptado al Código Civil Paraguayo (Ley N° 1183/85 y normas concordantes), con comparecencia, objeto, obligaciones, plazo, cláusula penal o rescisión, domicilio especial, jurisdicción competente en Paraguay y advertencias de revisión notarial/profesional.',
  },
  {
    id: 'dictamen-juridico',
    nombre: 'Dictamen Jurídico / Administrativo',
    categoria: 'Consultoría',
    descripcion: 'Opinión fundada con análisis de riesgos y alternativas.',
    instruccion:
      'Elabora un borrador editable de dictamen jurídico o informe administrativo con: antecedentes consultados, cuestión planteada, marco normativo paraguayo, análisis jurídico, matriz de riesgos y conclusión operativa.',
  },
  {
    id: 'intimacion-carta',
    nombre: 'Carta Documento / Intimación Fehaciente',
    categoria: 'Contractual',
    descripcion: 'Requerimiento formal con constitución en mora y plazo perentorio.',
    instruccion:
      'Redacta un borrador editable de intimación o carta documento bajo Derecho paraguayo, precisando los antecedentes contractuales o legales, el incumplimiento, el plazo perentorio de cumplimiento y los apercibimientos legales.',
  },
  {
    id: 'analisis-expediente',
    nombre: 'Análisis de Expediente, Hechos y Cronología',
    categoria: 'Análisis y Expedientes',
    descripcion: 'Extrae partes, fechas, pruebas, riesgos y cronología procesal.',
    instruccion:
      'Analiza el texto o documento adjunto del expediente y entrega: 1) Partes intervinientes y roles; 2) Cronología procesal ordenada por fecha; 3) Hechos controvertidos y admitidos; 4) Pruebas ofrecidas/pendientes; 5) Riesgos procesales, excepciones o caducidades potenciales.',
  },
  {
    id: 'revision-contrato',
    nombre: 'Revisión y Detección de Riesgos Contractuales',
    categoria: 'Análisis y Expedientes',
    descripcion: 'Auditoría de cláusulas abusivas, lagunas y contingencias.',
    instruccion:
      'Revisa el contrato o texto aportado desde la perspectiva del Derecho paraguayo e identifica: cláusulas de alto riesgo, desequilibrios o posibles nulidades, omisiones críticas (jurisdicción, mora, fuerza mayor, confidencialidad, tributos) y redacciones alternativas sugeridas.',
  },
  {
    id: 'preparacion-audiencia',
    nombre: 'Guía de Preparación de Audiencia',
    categoria: 'Litigación',
    descripcion: 'Teoría del caso, pliego de posiciones, preguntas y objeciones.',
    instruccion:
      'Prepara una guía estratégica de audiencia con: síntesis de la teoría del caso, puntos clave para alegato inicial/final, propuestas de preguntas para testigos o absolución de posiciones, posibles objeciones procesales y puntos de conciliación.',
  },
];
