import { jsPDF } from 'jspdf';
import type { HazardRecord, InspectionRecord } from '../types.ts';

function formatDateReadable(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function generateHazardPdfReport(options: {
  title: string;
  department?: string;
  reporterContact?: string;
  referenceNumber?: string;
  comments?: string;
  hazards: HazardRecord[];
  inspections?: InspectionRecord[];
}): void {
  const {
    title,
    department = 'City Public Works — Street Maintenance Division',
    reporterContact = 'Municipal Unit 04 · Road Inspection Team',
    referenceNumber,
    comments,
    hazards,
    inspections = [],
  } = options;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  let y = 18;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 18) {
      doc.addPage();
      y = 18;
    }
  };

  // Header bar
  doc.setFillColor(17, 17, 20);
  doc.rect(0, 0, pageWidth, 34, 'F');
  doc.setTextColor(250, 250, 250);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('SAFE EYE — ROAD HAZARD INSPECTION REPORT', margin, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(161, 161, 170);
  doc.text(title, margin, 21);
  doc.text(`Generated: ${formatDateReadable(new Date().toISOString())}`, margin, 27);
  if (referenceNumber) {
    doc.text(`Ref: ${referenceNumber}`, pageWidth - margin, 27, { align: 'right' });
  }

  y = 44;

  // Submission metadata block
  const commentLines = comments
    ? doc.splitTextToSize(comments, pageWidth - margin * 2 - 52).slice(0, 4)
    : [];
  const metaHeight = comments ? Math.max(30, 20 + commentLines.length * 4.5) : 22;

  doc.setDrawColor(212, 212, 216);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, y, pageWidth - margin * 2, metaHeight, 2, 2, 'FD');

  doc.setTextColor(24, 24, 27);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('Authority / Department:', margin + 4, y + 7);
  doc.text('Reporting Unit:', margin + 4, y + 14);

  doc.setFont('helvetica', 'normal');
  doc.text(department, margin + 48, y + 7);
  doc.text(reporterContact, margin + 48, y + 14);

  if (commentLines.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.text('Summary Notes:', margin + 4, y + 21);
    doc.setFont('helvetica', 'normal');
    doc.text(commentLines, margin + 48, y + 21);
  }

  y += metaHeight + 8;

  // KPI summary row
  const highCount = hazards.filter((h) => h.severity === 'High' && h.status !== 'Repaired').length;
  const repairedCount = hazards.filter((h) => h.status === 'Repaired').length;
  const pendingCount = hazards.filter((h) => h.status !== 'Repaired').length;

  const kpis = [
    { label: 'Total Hazards', value: String(hazards.length) },
    { label: 'High Severity', value: String(highCount) },
    { label: 'Pending Repair', value: String(pendingCount) },
    { label: 'Repaired', value: String(repairedCount) },
  ];

  const boxW = (pageWidth - margin * 2 - 9) / 4;
  kpis.forEach((kpi, idx) => {
    const bx = margin + idx * (boxW + 3);
    doc.setDrawColor(228, 228, 231);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(bx, y, boxW, 18, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(113, 113, 122);
    doc.text(kpi.label, bx + 4, y + 6.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(24, 24, 27);
    doc.text(kpi.value, bx + 4, y + 14);
  });

  y += 26;

  // Prioritized Hazard Details
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(24, 24, 27);
  doc.text('Prioritized Hazard Records', margin, y);
  y += 5;

  const sorted = [...hazards].sort((a, b) => b.priorityScore - a.priorityScore);

  sorted.forEach((hazard, idx) => {
    const hasEmbeddedJpeg = hazard.imageUrl.startsWith('data:image/jpeg;base64,');
    const cardHeight = 32;
    const textRightWidth = hasEmbeddedJpeg ? pageWidth - margin * 2 - 42 : pageWidth - margin * 2 - 8;

    ensureSpace(cardHeight + 4);
    doc.setDrawColor(228, 228, 231);
    doc.setFillColor(252, 252, 253);
    doc.roundedRect(margin, y, pageWidth - margin * 2, cardHeight, 1.5, 1.5, 'FD');

    if (hasEmbeddedJpeg) {
      try {
        doc.addImage(
          hazard.imageUrl,
          'JPEG',
          pageWidth - margin - 34,
          y + 3,
          30,
          26
        );
      } catch {
        // Ignore malformed image encodings safely
      }
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(24, 24, 27);
    doc.text(
      `#${idx + 1} · ${hazard.id} — ${hazard.type} (${hazard.severity} Severity)`,
      margin + 4,
      y + 6.5
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(63, 63, 70);
    doc.text(`Location: ${hazard.roadName}`, margin + 4, y + 12.5);
    doc.text(
      `GPS: ${hazard.lat.toFixed(5)}, ${hazard.lng.toFixed(5)}  |  Conf: ${hazard.confidence}%  |  Status: ${hazard.status}  |  ${formatDateReadable(hazard.capturedAt)}`,
      margin + 4,
      y + 18
    );

    const noteLines = doc.splitTextToSize(
      `Notes: ${hazard.inspectorNotes}  Action: ${hazard.recommendedAction}`,
      textRightWidth
    );
    doc.setTextColor(82, 82, 91);
    doc.text(noteLines.slice(0, 2), margin + 4, y + 23.5);

    y += cardHeight + 3;
  });

  if (inspections.length > 0) {
    ensureSpace(26);
    y += 4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(24, 24, 27);
    doc.text('Road Inspection Corridor History', margin, y);
    y += 5;

    inspections.slice(0, 8).forEach((insp) => {
      ensureSpace(16);
      doc.setDrawColor(228, 228, 231);
      doc.line(margin, y, pageWidth - margin, y);
      y += 5;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(24, 24, 27);
      doc.text(`${insp.id} · ${insp.roadName} (${insp.sourceType})`, margin, y);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(82, 82, 91);
      doc.text(
        `${formatDateReadable(insp.inspectedAt)} · ${insp.distanceKm} km · ${insp.framesAnalyzed} frames · ${insp.hazardsDetected} hazards`,
        margin,
        y + 4.5
      );
      y += 8;
    });
  }

  // Footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(113, 113, 122);
    doc.text(
      `SAFE EYE Road Hazard Intelligence · Page ${p} of ${totalPages}`,
      margin,
      pageHeight - 8
    );
  }

  const safeSlug = (referenceNumber || 'safe-eye-inspection-report')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-');
  doc.save(`${safeSlug}.pdf`);
}
