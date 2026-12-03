import type { GroundingSource } from '../ai/provider.ts';
import type { HybridSearchHit } from './engine.ts';
import type { CitationItem, IntelligenceMode, VerificationBadge, VerificationReport } from '../types.ts';

const OFFICIAL_PY_DOMAINS = [
  'bacn.gov.py',
  'csj.gov.py',
  'pj.gov.py',
  'gacetaoficial.gov.py',
  'paraguay.gov.py',
  'tsje.gov.py',
  'set.gov.py',
  'dnit.gov.py',
  'mtess.gov.py',
  'ministeriopublico.gov.py',
];

function isOfficialDomain(url: string): boolean {
  try {
    const hostname = new URL(url).hostname.toLowerCase();
    return OFFICIAL_PY_DOMAINS.some((d) => hostname === d || hostname.endsWith(`.${d}`));
  } catch {
    return false;
  }
}

export function verifyLegalResponse(params: {
  mode: IntelligenceMode;
  responseText: string;
  ragHits: HybridSearchHit[];
  groundingSources: GroundingSource[];
}): VerificationReport {
  const { mode, responseText, ragHits, groundingSources } = params;
  const citas: CitationItem[] = [];
  const advertencias: string[] = [];

  // 1. Citas respaldadas por documentos indexados localmente en el repositorio RAG
  const seenDocs = new Set<string>();
  for (const hit of ragHits) {
    if (seenDocs.has(hit.documento.id)) continue;
    seenDocs.add(hit.documento.id);

    const estadoVerificacion: VerificationBadge =
      hit.documento.estadoVigencia === 'vigente' || hit.documento.estadoVigencia === 'modificada'
        ? 'Fuente verificada'
        : 'Vigencia no determinada';

    citas.push({
      titulo: hit.documento.titulo,
      origen: 'repositorio_local',
      url: hit.documento.urlOrigen,
      normaOExpediente: hit.documento.numeroNorma,
      articulo: hit.fragmento.articuloRef,
      vigencia: hit.documento.estadoVigencia,
      estadoVerificacion,
      caracterJurisprudencial:
        hit.documento.tipoDocumental === 'Sentencia' ? 'persuasiva' : 'no_aplica',
      extracto: hit.fragmento.contenido.slice(0, 220),
    });
  }

  // 2. Citas obtenidas mediante Google Search Grounding en fuentes reales
  for (const src of groundingSources) {
    const official = isOfficialDomain(src.uri);
    citas.push({
      titulo: src.title,
      origen: 'busqueda_oficial',
      url: src.uri,
      vigencia: official ? 'no_comprobada' : 'no_comprobada',
      estadoVerificacion: official ? 'Fuente verificada' : 'Fuente pendiente de verificación',
      caracterJurisprudencial: 'no_aplica',
    });
  }

  // 3. Detección textual de leyes/artículos mencionados en la respuesta sin respaldo en corpus local ni búsqueda oficial
  const mentionedLaws = new Set<string>();
  const lawRegex = /(?:Ley|Decreto|Acordada)\s*N?[°º]?\s*[0-9]{1,6}(?:\/[0-9]{2,4})?/gi;
  for (const match of responseText.matchAll(lawRegex)) {
    mentionedLaws.add(match[0].trim());
  }

  for (const lawRef of mentionedLaws) {
    const coveredByLocal = ragHits.some(
      (h) =>
        h.documento.numeroNorma !== 'S/N' &&
        lawRef.toLowerCase().includes(h.documento.numeroNorma.toLowerCase())
    );
    const coveredByWeb = groundingSources.some((g) =>
      g.title.toLowerCase().includes(lawRef.toLowerCase())
    );
    if (!coveredByLocal && !coveredByWeb && citas.length < 15) {
      citas.push({
        titulo: `${lawRef} (mención textual en análisis)`,
        origen: 'referencia_textual',
        normaOExpediente: lawRef,
        vigencia: 'no_comprobada',
        estadoVerificacion: 'Fuente pendiente de verificación',
        caracterJurisprudencial: 'no_aplica',
      });
    }
  }

  const citasVerificadas = citas.filter((c) => c.estadoVerificacion === 'Fuente verificada').length;
  const citasPendientes = citas.filter((c) => c.estadoVerificacion !== 'Fuente verificada').length;

  if (mode === 'juridico') {
    if (ragHits.length === 0 && groundingSources.length === 0) {
      advertencias.push(
        'No se recuperaron documentos locales ni enlaces web oficiales en esta consulta; contrasta las citas en BACN o CSJ antes de presentar escritos.'
      );
    }
    if (citasPendientes > 0) {
      advertencias.push(
        `${citasPendientes} referencia(s) citada(s) figuran como pendientes de verificación documental o vigencia no determinada.`
      );
    }
  }

  let estadoGlobal: VerificationBadge = 'Información insuficiente';
  if (mode === 'general') {
    estadoGlobal = citasVerificadas > 0 ? 'Fuente verificada' : 'Fuente pendiente de verificación';
  } else if (citasVerificadas > 0 && citasPendientes === 0) {
    estadoGlobal = 'Fuente verificada';
  } else if (citasVerificadas > 0) {
    estadoGlobal = 'Vigencia no determinada';
  } else if (citas.length > 0) {
    estadoGlobal = 'Fuente pendiente de verificación';
  }

  return {
    estadoGlobal,
    fuentesLocalesConsultadas: ragHits.length,
    fuentesWebOficiales: groundingSources.length,
    citasVerificadas,
    citasPendientes,
    advertencias,
    citas,
  };
}
