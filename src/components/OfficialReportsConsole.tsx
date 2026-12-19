import React, { useEffect, useMemo, useState } from 'react';
import {
  ClipboardList,
  CheckCircle2,
  Download,
  MapPin,
  Wrench,
  FileText,
  ExternalLink,
  Loader2,
  AlertCircle,
  Eye,
  Send,
} from 'lucide-react';
import type {
  HazardRecord,
  OfficialReportSubmission,
  OperatorSession,
  ReportStatus,
} from '../types.ts';
import { SeverityIndicator, StatusIndicator } from './HazardBadge.tsx';
import { generateHazardPdfReport } from '../utils/pdfReport.ts';
import { ResilientImage } from './ResilientImage.tsx';

interface OfficialReportsConsoleProps {
  session: OperatorSession;
  hazards: HazardRecord[];
  reports: OfficialReportSubmission[];
  initialSelectedReportId?: string | null;
  onReportUpdated: () => Promise<void>;
  onLocateOnMap: (hazard: HazardRecord) => void;
  onOpenInInbox: (hazard: HazardRecord) => void;
}

const CREW_OPTIONS = [
  'Unassigned',
  'Asphalt Patch Crew Alpha',
  'Drainage & Stormwater Unit B',
  'Road Edge & Guardrail Unit C',
  'Emergency Rapid Response Crew 01',
];

const STATUS_BADGE_MAP: Record<ReportStatus, { label: string; colorClass: string }> = {
  Dispatched: { label: 'Awaiting Review', colorClass: 'text-amber-400' },
  Acknowledged: { label: 'Acknowledged', colorClass: 'text-blue-400' },
  'In Progress': { label: 'Crew In Progress', colorClass: 'text-sky-300' },
  Resolved: { label: 'Resolved & Repaired', colorClass: 'text-emerald-400' },
};

export const OfficialReportsConsole: React.FC<OfficialReportsConsoleProps> = ({
  session,
  hazards,
  reports,
  initialSelectedReportId,
  onReportUpdated,
  onLocateOnMap,
  onOpenInInbox,
}) => {
  const [statusFilter, setStatusFilter] = useState<'All' | ReportStatus>('All');
  const [selectedReportId, setSelectedReportId] = useState<string | null>(
    initialSelectedReportId ?? reports[0]?.id ?? null
  );
  const [showBoundingBoxes, setShowBoundingBoxes] = useState(true);

  const [editStatus, setEditStatus] = useState<ReportStatus>('Acknowledged');
  const [assignedCrew, setAssignedCrew] = useState(CREW_OPTIONS[0]);
  const [officialResponse, setOfficialResponse] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialSelectedReportId) {
      setSelectedReportId(initialSelectedReportId);
    }
  }, [initialSelectedReportId]);

  const filteredReports = useMemo(() => {
    if (statusFilter === 'All') return reports;
    return reports.filter((r) => r.status === statusFilter);
  }, [reports, statusFilter]);

  const selectedReport = useMemo(
    () =>
      filteredReports.find((r) => r.id === selectedReportId) ??
      filteredReports[0] ??
      null,
    [filteredReports, selectedReportId]
  );

  const linkedHazards = useMemo(() => {
    if (!selectedReport) return [];
    return hazards.filter((h) => selectedReport.hazardIds.includes(h.id));
  }, [hazards, selectedReport]);

  useEffect(() => {
    if (selectedReport) {
      setEditStatus(selectedReport.status);
      setAssignedCrew(selectedReport.assignedCrew || CREW_OPTIONS[0]);
      setOfficialResponse(selectedReport.officialResponse || '');
      setFeedback(null);
      setError(null);
    }
  }, [selectedReport?.id]);

  const handleSaveOfficialAction = async (override?: {
    status?: ReportStatus;
    markHazardsRepaired?: boolean;
    defaultNote?: string;
  }) => {
    if (!selectedReport) return;
    setIsSaving(true);
    setError(null);
    setFeedback(null);

    const nextStatus = override?.status ?? editStatus;
    const nextResponse =
      officialResponse.trim() ||
      override?.defaultNote ||
      `Reviewed by ${session.unitName} (${session.department || 'Municipal Authority'}).`;

    try {
      const response = await fetch(`/api/reports/${encodeURIComponent(selectedReport.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: nextStatus,
          assignedCrew: assignedCrew === 'Unassigned' ? '' : assignedCrew,
          officialResponse: nextResponse,
          reviewedBy: `${session.unitName} · ${session.operatorId}`,
          markHazardsRepaired: override?.markHazardsRepaired || nextStatus === 'Resolved',
        }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || 'Failed to update official report.');
      }

      setEditStatus(nextStatus);
      setOfficialResponse(nextResponse);
      await onReportUpdated();
      setFeedback(
        nextStatus === 'Resolved'
          ? `Report ${selectedReport.referenceNumber} resolved and linked road hazards marked Repaired.`
          : `Report ${selectedReport.referenceNumber} updated to ${nextStatus}.`
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save official update.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadWorkOrder = (report: OfficialReportSubmission) => {
    const reportHazards = hazards.filter((h) => report.hazardIds.includes(h.id));
    generateHazardPdfReport({
      title: `Municipal Work Order — ${report.referenceNumber}`,
      department: report.department,
      reporterContact: report.reporterContact,
      referenceNumber: report.referenceNumber,
      comments: `${report.comments}${
        report.officialResponse ? `\n\nOfficial Action: ${report.officialResponse}` : ''
      }${report.assignedCrew ? `\nAssigned Crew: ${report.assignedCrew}` : ''}`,
      hazards: reportHazards.length > 0 ? reportHazards : hazards.slice(0, 1),
    });
  };

  const awaitingCount = useMemo(
    () => reports.filter((r) => r.status === 'Dispatched').length,
    [reports]
  );

  const inProgressCount = useMemo(
    () => reports.filter((r) => r.status === 'Acknowledged' || r.status === 'In Progress').length,
    [reports]
  );

  const resolvedReportsCount = useMemo(
    () => reports.filter((r) => r.status === 'Resolved').length,
    [reports]
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Official Reports Review Queue
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Inspect citizen and field-unit hazard reports, verify photographic evidence, dispatch repair crews, and close resolved work orders.
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-lg bg-[#141418] border border-zinc-800/80 self-start">
          {(['All', 'Dispatched', 'Acknowledged', 'In Progress', 'Resolved'] as const).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`h-8 px-2.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  statusFilter === st
                    ? 'bg-amber-600/20 text-amber-200 border border-amber-500/40'
                    : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                }`}
              >
                {st === 'Dispatched' ? `New (${awaitingCount})` : st}
              </button>
            )
          )}
        </div>
      </div>

      {/* Queue Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="px-4 py-3 rounded-xl bg-[#111114] border border-zinc-800/80 flex items-center justify-between">
          <span className="text-xs text-zinc-400">Total Reports</span>
          <span className="text-base font-mono tabular-nums font-semibold text-white">
            {reports.length}
          </span>
        </div>
        <div className="px-4 py-3 rounded-xl bg-[#111114] border border-zinc-800/80 flex items-center justify-between">
          <span className="text-xs text-zinc-400">Awaiting Review</span>
          <span className="text-base font-mono tabular-nums font-semibold text-amber-400">
            {awaitingCount}
          </span>
        </div>
        <div className="px-4 py-3 rounded-xl bg-[#111114] border border-zinc-800/80 flex items-center justify-between">
          <span className="text-xs text-zinc-400">Active Dispatch</span>
          <span className="text-base font-mono tabular-nums font-semibold text-blue-400">
            {inProgressCount}
          </span>
        </div>
        <div className="px-4 py-3 rounded-xl bg-[#111114] border border-zinc-800/80 flex items-center justify-between">
          <span className="text-xs text-zinc-400">Resolved</span>
          <span className="text-base font-mono tabular-nums font-semibold text-emerald-400">
            {resolvedReportsCount}
          </span>
        </div>
      </div>

      {/* Main Master-Detail Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Submitted Reports List */}
        <div className="lg:col-span-5 space-y-2.5 max-h-[720px] overflow-y-auto pr-1">
          {filteredReports.length === 0 ? (
            <div className="p-10 rounded-xl bg-[#111114] border border-zinc-800/80 text-center text-sm text-zinc-500">
              <ClipboardList className="w-6 h-6 mx-auto mb-2 text-zinc-600" />
              No submitted citizen or field reports match this filter.
            </div>
          ) : (
            filteredReports.map((rep) => {
              const isSelected = selectedReport?.id === rep.id;
              const statusMeta = STATUS_BADGE_MAP[rep.status] || STATUS_BADGE_MAP.Dispatched;
              const repHazards = hazards.filter((h) => rep.hazardIds.includes(h.id));
              const hasHigh = repHazards.some((h) => h.severity === 'High');

              return (
                <button
                  key={rep.id}
                  type="button"
                  onClick={() => setSelectedReportId(rep.id)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer space-y-2 ${
                    isSelected
                      ? 'bg-[#171510] border-amber-500/60'
                      : 'bg-[#111114] border-zinc-800/80 hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-semibold text-white">
                      {rep.referenceNumber}
                    </span>
                    <span className={`text-xs font-medium ${statusMeta.colorClass}`}>
                      {statusMeta.label}
                    </span>
                  </div>

                  <div className="text-xs text-zinc-300 font-medium truncate">
                    {rep.department}
                  </div>
                  <div className="text-xs text-zinc-400 line-clamp-2 leading-relaxed">
                    {rep.comments || 'No additional reporter comments provided.'}
                  </div>

                  <div className="pt-2 border-t border-zinc-800/70 flex items-center justify-between text-[11px] text-zinc-500 font-mono tabular-nums">
                    <span>
                      {rep.hazardIds.length} hazard(s) ·{' '}
                      {hasHigh ? 'Contains High Severity' : 'Standard Priority'}
                    </span>
                    <span>{new Date(rep.submittedAt).toLocaleDateString()}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Right: Detailed Official Review & Crew Dispatch Panel */}
        <div className="lg:col-span-7">
          {selectedReport ? (
            <div className="p-5 rounded-xl bg-[#111114] border border-zinc-800/80 space-y-5">
              {/* Report Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-zinc-800/80">
                <div>
                  <div className="flex items-center gap-2 text-xs font-mono text-amber-400">
                    <FileText className="w-3.5 h-3.5" />
                    <span>{selectedReport.referenceNumber}</span>
                    <span className="text-zinc-600">·</span>
                    <span className={STATUS_BADGE_MAP[selectedReport.status].colorClass}>
                      {STATUS_BADGE_MAP[selectedReport.status].label}
                    </span>
                  </div>
                  <h2 className="text-lg font-semibold text-white mt-1">
                    {selectedReport.department}
                  </h2>
                  <p className="text-xs text-zinc-400 mt-1">
                    Submitted by <span className="text-zinc-200">{selectedReport.reporterContact}</span>{' '}
                    on {new Date(selectedReport.submittedAt).toLocaleString()}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleDownloadWorkOrder(selectedReport)}
                  className="h-9 px-3.5 rounded-lg bg-[#16161a] hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-100 flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-amber-400" />
                  <span>Work Order PDF</span>
                </button>
              </div>

              {/* Citizen / Unit Comments */}
              <div className="p-3.5 rounded-lg bg-[#09090b] border border-zinc-800/80 text-xs">
                <span className="text-zinc-500 font-medium block mb-1">
                  Reporter Observations
                </span>
                <p className="text-zinc-200 leading-relaxed">
                  {selectedReport.comments || 'No additional observations entered by reporter.'}
                </p>
              </div>

              {/* Linked Hazard Evidence Cards */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Attached Road Hazard Evidence ({linkedHazards.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowBoundingBoxes((v) => !v)}
                    className="h-7 px-2.5 rounded bg-[#16161a] border border-zinc-800 text-[11px] text-zinc-300 flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3 h-3" />
                    <span>{showBoundingBoxes ? 'Hide AI Boxes' : 'Show AI Boxes'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[300px] overflow-y-auto pr-1">
                  {linkedHazards.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg bg-[#09090b] border border-zinc-800/80 overflow-hidden flex flex-col"
                    >
                      <div className="relative h-32 bg-black">
                        <ResilientImage
                          src={item.imageUrl}
                          alt={item.type}
                          className="w-full h-full object-cover"
                        />
                        {showBoundingBoxes && (
                          <div
                            className="absolute border-2 border-amber-400 bg-amber-400/10 pointer-events-none"
                            style={{
                              left: `${item.boundingBox.x}%`,
                              top: `${item.boundingBox.y}%`,
                              width: `${item.boundingBox.width}%`,
                              height: `${item.boundingBox.height}%`,
                            }}
                          >
                            <span className="absolute -top-5 left-0 px-1 py-0.5 text-[10px] font-mono bg-amber-600 text-zinc-950 font-semibold rounded-xs whitespace-nowrap">
                              {item.type} · {item.confidence}%
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="p-3 space-y-2 flex-1 flex flex-col justify-between text-xs">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-white">{item.type}</span>
                            <SeverityIndicator severity={item.severity} />
                          </div>
                          <div className="text-zinc-400 mt-0.5 truncate">{item.roadName}</div>
                          <div className="flex items-center justify-between mt-1.5 text-[11px] font-mono text-zinc-500">
                            <span>
                              {item.lat.toFixed(4)}, {item.lng.toFixed(4)}
                            </span>
                            <StatusIndicator status={item.status} />
                          </div>
                        </div>

                        <div className="pt-2 border-t border-zinc-800/70 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onLocateOnMap(item)}
                            className="flex-1 h-7 rounded bg-[#141418] hover:bg-zinc-800 border border-zinc-800 text-[11px] text-zinc-200 flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <MapPin className="w-3 h-3 text-amber-400" />
                            <span>Map Pin</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenInInbox(item)}
                            className="flex-1 h-7 rounded bg-[#141418] hover:bg-zinc-800 border border-zinc-800 text-[11px] text-zinc-200 flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Inspect</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Official Review & Crew Assignment Form */}
              <div className="p-4 rounded-xl bg-[#09090b] border border-zinc-800/90 space-y-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                    Official Review &amp; Dispatch Action
                  </h3>
                  {selectedReport.reviewedBy && (
                    <span className="text-[11px] font-mono text-zinc-500">
                      Last updated by {selectedReport.reviewedBy}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">
                      Report Resolution Status
                    </label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as ReportStatus)}
                      className="w-full h-9 px-2.5 rounded-lg bg-[#111114] border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
                    >
                      <option value="Dispatched">Dispatched (Awaiting Review)</option>
                      <option value="Acknowledged">Acknowledged by Authority</option>
                      <option value="In Progress">Crew In Progress</option>
                      <option value="Resolved">Resolved &amp; Mark Hazards Repaired</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">
                      Assign Maintenance Crew
                    </label>
                    <select
                      value={assignedCrew}
                      onChange={(e) => setAssignedCrew(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg bg-[#111114] border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
                    >
                      {CREW_OPTIONS.map((crew) => (
                        <option key={crew} value={crew}>
                          {crew}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">
                    Official Response / Work Order Directive
                  </label>
                  <textarea
                    rows={2}
                    value={officialResponse}
                    onChange={(e) => setOfficialResponse(e.target.value)}
                    placeholder="Enter crew dispatch instructions or public status update for the citizen reporter..."
                    className="w-full p-2.5 rounded-lg bg-[#111114] border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500 resize-none"
                  />
                </div>

                {error && (
                  <div className="p-2.5 rounded-lg bg-red-950/50 border border-red-800/70 text-xs text-red-300 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {feedback && (
                  <div className="p-2.5 rounded-lg bg-emerald-950/40 border border-emerald-800/70 text-xs text-emerald-300 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{feedback}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {selectedReport.status === 'Dispatched' && (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() =>
                        void handleSaveOfficialAction({
                          status: 'Acknowledged',
                          defaultNote: `Report acknowledged by ${session.unitName}; scheduled for road crew inspection.`,
                        })
                      }
                      className="h-9 px-3.5 rounded-lg bg-[#16161a] hover:bg-zinc-800 border border-zinc-700 text-xs font-medium text-zinc-100 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Wrench className="w-3.5 h-3.5 text-amber-400" />
                      <span>Acknowledge Receipt</span>
                    </button>
                  )}

                  {selectedReport.status !== 'Resolved' && (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() =>
                        void handleSaveOfficialAction({
                          status: 'Resolved',
                          markHazardsRepaired: true,
                          defaultNote: `Repairs completed and verified by ${session.unitName}.`,
                        })
                      }
                      className="h-9 px-3.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Mark Resolved &amp; Repaired</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => void handleSaveOfficialAction()}
                    className="ml-auto h-9 px-4 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-zinc-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    {isSaving ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>Save Official Update</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-10 rounded-xl bg-[#111114] border border-zinc-800/80 text-center text-sm text-zinc-500">
              Select a submitted report on the left to inspect evidence and dispatch crews.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
