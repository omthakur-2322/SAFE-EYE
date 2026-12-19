import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  Square,
  Send,
  Download,
  CheckCircle2,
  FileText,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import type {
  HazardRecord,
  OfficialReportSubmission,
  OperatorSession,
} from '../types.ts';
import { SeverityIndicator } from './HazardBadge.tsx';
import { generateHazardPdfReport } from '../utils/pdfReport.ts';
import { ResilientImage } from './ResilientImage.tsx';

interface ReportsViewProps {
  session: OperatorSession;
  hazards: HazardRecord[];
  reports: OfficialReportSubmission[];
  preselectedHazardId?: string | null;
  onReportSubmitted: () => Promise<void>;
}

const DEPARTMENTS = [
  'City Public Works — Street Maintenance Division',
  'Department of Transportation — Roadway & Drainage Engineering',
  'Municipal Traffic Safety & Active Mobility Office',
  'Regional Highway & Arterial Repair Authority',
];

export const ReportsView: React.FC<ReportsViewProps> = ({
  session,
  hazards,
  reports,
  preselectedHazardId,
  onReportSubmitted,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    if (preselectedHazardId) return [preselectedHazardId];
    return hazards
      .filter((h) => h.status === 'Pending' || h.status === 'Needs Review')
      .slice(0, 2)
      .map((h) => h.id);
  });

  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [reporterContact, setReporterContact] = useState(
    `${session.unitName} · ID: ${session.operatorId}`
  );
  const [comments, setComments] = useState(
    'Priority crew inspection requested for high-severity surface hazards along active commuter routes.'
  );
  const [confirmedAccurate, setConfirmedAccurate] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSubmission, setLastSubmission] = useState<OfficialReportSubmission | null>(null);

  useEffect(() => {
    if (preselectedHazardId && !selectedIds.includes(preselectedHazardId)) {
      setSelectedIds((prev) => [preselectedHazardId, ...prev]);
    }
  }, [preselectedHazardId]);

  const selectedHazards = useMemo(
    () => hazards.filter((h) => selectedIds.includes(h.id)),
    [hazards, selectedIds]
  );

  const toggleHazard = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleDownloadPdf = (overrideSubmission?: OfficialReportSubmission) => {
    const targetHazards = overrideSubmission
      ? hazards.filter((h) => overrideSubmission.hazardIds.includes(h.id))
      : selectedHazards.length > 0
        ? selectedHazards
        : hazards;

    generateHazardPdfReport({
      title: overrideSubmission
        ? `Official Municipal Dispatch — ${overrideSubmission.referenceNumber}`
        : 'Official Road Hazard Submission Package',
      department: overrideSubmission?.department || department,
      reporterContact: overrideSubmission?.reporterContact || reporterContact,
      referenceNumber: overrideSubmission?.referenceNumber,
      comments: overrideSubmission?.comments || comments,
      hazards: targetHazards,
    });
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (selectedHazards.length === 0) {
      setError('Select at least one hazard report from Step 1.');
      return;
    }
    if (!confirmedAccurate) {
      setError('Please confirm that the selected hazard details are accurate before submitting.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          department,
          reporterContact,
          comments,
          hazardIds: selectedHazards.map((h) => h.id),
        }),
      });
      const payload = (await response.json()) as {
        error?: string;
        submission?: OfficialReportSubmission;
      };
      if (!response.ok || !payload.submission) {
        throw new Error(payload.error || 'Failed to submit official hazard report.');
      }

      setLastSubmission(payload.submission);
      await onReportSubmitted();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to submit report.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Report to Officials</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Select one or more inbox hazard records, review evidence, submit to road authorities, and export a PDF report.
          </p>
        </div>

        <button
          type="button"
          onClick={() => handleDownloadPdf()}
          className="h-10 px-4 rounded-lg bg-[#16161a] hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-100 flex items-center gap-2 self-start sm:self-auto whitespace-nowrap cursor-pointer"
        >
          <Download className="w-4 h-4 text-blue-400" />
          <span>Download PDF Report ({selectedHazards.length || hazards.length})</span>
        </button>
      </div>

      {lastSubmission && (
        <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold text-emerald-200">
                Report Dispatched · Reference {lastSubmission.referenceNumber}
              </div>
              <div className="text-xs text-emerald-300/80 mt-0.5">
                {lastSubmission.hazardIds.length} hazard record(s) submitted to {lastSubmission.department}.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleDownloadPdf(lastSubmission)}
            className="h-8 px-3 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Receipt PDF</span>
          </button>
        </div>
      )}

      {/* 3-Step Submission Layout matching Screenshot Screen 5 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Step 1 & Step 2 */}
        <div className="lg:col-span-6 space-y-5">
          {/* Step 1 */}
          <div className="p-5 rounded-xl bg-[#111114] border border-zinc-800/80 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">1. Select Inbox Reports</h2>
              <span className="text-xs font-mono tabular-nums text-blue-400">
                {selectedIds.length} Selected
              </span>
            </div>

            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {hazards.map((item) => {
                const checked = selectedIds.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleHazard(item.id)}
                    className={`w-full p-3 rounded-lg border text-left flex items-center gap-3 transition-colors cursor-pointer ${
                      checked
                        ? 'bg-[#16161b] border-blue-500/60'
                        : 'bg-[#09090b] border-zinc-800/80 hover:border-zinc-700'
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="w-4 h-4 text-blue-500 shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-zinc-600 shrink-0" />
                    )}
                    <ResilientImage
                      src={item.imageUrl}
                      alt={item.type}
                      className="w-12 h-9 rounded object-cover border border-zinc-800 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        Inbox {item.inboxIndex} — {item.type}
                      </div>
                      <div className="text-[11px] text-zinc-400 truncate">
                        {item.roadName} · {new Date(item.capturedAt).toLocaleDateString()}
                      </div>
                    </div>
                    <SeverityIndicator severity={item.severity} />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2 */}
          <div className="p-5 rounded-xl bg-[#111114] border border-zinc-800/80 space-y-3">
            <h2 className="text-sm font-semibold text-white">2. Review Hazard Evidence</h2>
            {selectedHazards.length === 0 ? (
              <p className="text-xs text-zinc-500 py-4 text-center">
                Select one or more hazards above to preview evidence.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
                {selectedHazards.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-lg bg-[#09090b] border border-zinc-800/80 space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-zinc-100">
                        Inbox {item.inboxIndex} — {item.type}
                      </span>
                      <span className="text-[11px] font-mono text-zinc-400">{item.id}</span>
                    </div>
                    <div className="text-[11px] text-zinc-400 font-mono tabular-nums">
                      Location: {item.roadName} · {item.lat.toFixed(4)}, {item.lng.toFixed(4)}
                    </div>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      Notes: {item.inspectorNotes}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Step 3 Official Submission Form */}
        <div className="lg:col-span-6 space-y-5">
          <form
            onSubmit={handleSubmitReport}
            className="p-5 rounded-xl bg-[#111114] border border-zinc-800/80 space-y-4"
          >
            <h2 className="text-sm font-semibold text-white">3. Official Submission Details</h2>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                Road Authority or Department
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#09090b] border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-blue-500"
              >
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                Reporter Contact Details
              </label>
              <input
                type="text"
                value={reporterContact}
                onChange={(e) => setReporterContact(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#09090b] border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-blue-500"
              />
              <p className="text-[11px] text-zinc-500 mt-1">
                Used for status updates from the receiving municipal road authority.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                Additional Comments
              </label>
              <textarea
                rows={4}
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                className="w-full p-3 rounded-lg bg-[#09090b] border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-blue-500 resize-none"
              />
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#09090b] border border-zinc-800/80 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmedAccurate}
                onChange={(e) => setConfirmedAccurate(e.target.checked)}
                className="mt-0.5 accent-blue-600"
              />
              <span className="text-xs text-zinc-300 leading-relaxed">
                I confirm that the selected road hazard details, GPS coordinates, and photos are accurate
                and ready for municipal crew dispatch.
              </span>
            </label>

            {error && (
              <div className="p-3 rounded-lg bg-red-950/50 border border-red-800/70 text-xs text-red-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => handleDownloadPdf()}
                className="h-10 rounded-lg bg-[#16161a] hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-medium flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4 text-zinc-400" />
                <span>Export PDF Package</span>
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="h-10 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Submitting...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Submit Report</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Past Official Submissions Log */}
          <div className="rounded-xl bg-[#111114] border border-zinc-800/80 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-zinc-800/80 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Dispatched Authority Reports
              </h3>
              <span className="text-xs font-mono tabular-nums text-zinc-500">
                {reports.length} filed
              </span>
            </div>
            <div className="divide-y divide-zinc-800/70">
              {reports.map((rep) => (
                <div
                  key={rep.id}
                  className="px-5 py-3.5 flex items-start justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <FileText className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                      <span className="text-xs font-mono font-semibold text-white">
                        {rep.referenceNumber}
                      </span>
                      <span
                        className={`text-[11px] font-medium ${
                          rep.status === 'Resolved'
                            ? 'text-emerald-400'
                            : rep.status === 'In Progress'
                              ? 'text-sky-300'
                              : rep.status === 'Acknowledged'
                                ? 'text-blue-400'
                                : 'text-amber-400'
                        }`}
                      >
                        {rep.status}
                      </span>
                    </div>
                    <div className="text-xs text-zinc-400 truncate mt-1">{rep.department}</div>
                    {rep.officialResponse && (
                      <div className="text-xs text-emerald-300/90 mt-1 leading-relaxed">
                        Official update: {rep.officialResponse}
                        {rep.assignedCrew ? ` (${rep.assignedCrew})` : ''}
                      </div>
                    )}
                    <div className="text-[11px] font-mono text-zinc-500 mt-0.5">
                      {rep.hazardIds.length} hazard(s) ·{' '}
                      {new Date(rep.submittedAt).toLocaleString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDownloadPdf(rep)}
                    className="h-8 px-3 rounded-md bg-[#16161a] hover:bg-zinc-800 border border-zinc-800 text-xs text-zinc-200 flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>PDF</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
