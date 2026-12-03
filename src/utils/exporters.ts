import { jsPDF } from 'jspdf';

function sanitizeFileName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9áéíóúñ_-]+/gi, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60) || 'documento_lexia';
}

export function exportAsWord(title: string, content: string, subtitle?: string): void {
  const escapedTitle = title.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const escapedSub = (subtitle || 'Documento generado en LEXIA AI — Sujeto a revisión profesional')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const htmlParagraphs = content
    .split(/\r?\n/)
    .map((line) => {
      const safe = line.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      if (!safe.trim()) return '<p style="margin: 6pt 0;">&nbsp;</p>';
      if (/^#{1,3}\s+/.test(safe)) {
        return `<h3 style="font-family: Georgia, serif; color: #0B1E3D; margin: 12pt 0 4pt 0;">${safe.replace(/^#{1,3}\s+/, '')}</h3>`;
      }
      return `<p style="font-family: Calibri, Arial, sans-serif; font-size: 11pt; line-height: 1.5; margin: 4pt 0;">${safe}</p>`;
    })
    .join('\n');

  const wordHtml = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="es">
<head><meta charset="utf-8"><title>${escapedTitle}</title></head>
<body style="margin: 2.5cm; color: #111827;">
  <div style="border-bottom: 1.5pt solid #0B1E3D; padding-bottom: 8pt; margin-bottom: 16pt;">
    <p style="font-size: 9pt; color: #475569; margin: 0 0 4pt 0;">LEXIA AI · Plataforma de Inteligencia Híbrida y Derecho Paraguayo</p>
    <h1 style="font-size: 16pt; color: #0B1E3D; margin: 0;">${escapedTitle}</h1>
    <p style="font-size: 9.5pt; color: #64748B; margin: 4pt 0 0 0;">${escapedSub}</p>
  </div>
  ${htmlParagraphs}
</body>
</html>`;

  const blob = new Blob(['\ufeff', wordHtml], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${sanitizeFileName(title)}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportAsPdf(title: string, content: string, subtitle?: string): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 18;
  const maxWidth = pageWidth - margin * 2;
  let y = 20;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('LEXIA AI · INTELIGENCIA HÍBRIDA Y DERECHO PARAGUAYO', margin, y);
  y += 6;

  doc.setFontSize(14);
  doc.setTextColor(11, 30, 61);
  const titleLines = doc.splitTextToSize(title, maxWidth);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 6 + 2;

  if (subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    const subLines = doc.splitTextToSize(subtitle, maxWidth);
    doc.text(subLines, margin, y);
    y += subLines.length * 4.5 + 3;
  }

  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y, pageWidth - margin, y);
  y += 7;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);

  const paragraphs = content.split(/\r?\n/);
  for (const raw of paragraphs) {
    const line = raw.replace(/\*\*/g, '').replace(/^#{1,3}\s+/, '');
    if (!line.trim()) {
      y += 3.5;
      continue;
    }
    const wrapped = doc.splitTextToSize(line, maxWidth);
    for (const wLine of wrapped) {
      if (y > pageHeight - 18) {
        doc.addPage();
        y = 18;
      }
      doc.text(wLine, margin, y);
      y += 5;
    }
    y += 1;
  }

  doc.save(`${sanitizeFileName(title)}.pdf`);
}
