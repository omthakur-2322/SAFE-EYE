import React, { useMemo } from 'react';
import {
  Video,
  Inbox,
  FileCheck2,
  Map as MapIcon,
  ArrowRight,
  AlertTriangle,
  Wrench,
  Route,
  ShieldAlert,
  Download,
  ClipboardList,
  Camera,
  FileText,
} from 'lucide-react';
import type {
  AppView,
  HazardRecord,
  HazardType,
  InspectionRecord,
  OfficialReportSubmission,
  OperatorSession,
} from '../types.ts';
import { SeverityIndicator, StatusIndicator } from './HazardBadge.tsx';
import { HazardGoogleMap } from './HazardGoogleMap.tsx';
import { ResilientImage } from './ResilientImage.tsx';

interface DashboardViewProps {
  session: OperatorSession;
  hazards: HazardRecord[];
  inspections: InspectionRecord[];
  reports: OfficialReportSubmission[];
  onNavigate: (view: AppView) => void;
  onSelectHazardInInbox: (hazard: HazardRecord) => void;
  onSelectHazardOnMap: (hazard: HazardRecord) => void;
  onSelectReportForReview: (report: OfficialReportSubmission) => void;
  onDownloadPriorityPdf: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  session,
  hazards,
  inspections,
  reports,
  onNavigate,
  onSelectHazardInInbox,
  onSelectHazardOnMap,
  onSelectReportForReview,
  onDownloadPriorityPdf,
}) => {
  const isOfficial = session.portalRole === 'official';

  const highSeverityCount = useMemo(
    () => hazards.filter((h) => h.severity === 'High' && h.status !== 'Repaired').length,
    [hazards]
  );

  const pendingRepairsCount = useMemo(
    () => hazards.filter((h) => h.status !== 'Repaired').length,
    [hazards]
  );

  const awaitingReviewReports = useMemo(
    () => reports.filter((r) => r.status === 'Dispatched'),
    [reports]
  );

  const maintenancePriorityList = useMemo(
    () =>
      [...hazards]
        .filter((h) => h.status !== 'Repaired')
        .sort((a, b) => b.priorityScore - a.priorityScore)
        .slice(0, 5),
    [hazards]
  );

  const recentActivity = useMemo(() => hazards.slice(0, 4), [hazards]);

  const categoryBreakdown = useMemo(() => {
    const categories: HazardType[] = [
      'Pothole',
      'Cracked Surface',
      'Damaged Road Edge',
      'Standing Water',
      'Debris / Obstacle',
    ];
    return categories.map((cat) => {
      const count = hazards.filter((h) => h.type === cat).length;
      const pct = hazards.length > 0 ? Math.round((count / hazards.length) * 100) : 0;
      return { cat, count, pct };
    });
  }, [hazards]);

  const repairedCount = useMemo(
    () => hazards.filter((h) => h.status === 'Repaired').length,
    [hazards]
  );

  return (
    <div className="space-y-6">
      {/* Role-Specific Hero Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div>
          <p
            className={`text-xs font-medium mb-1 ${
              isOfficial ? 'text-amber-400' : 'text-blue-400'
            }`}
          >
            {isOfficial
              ? `Municipal Authority Console · ${session.department || 'City Public Works'}`
              : `Citizen Road Safety Portal · ${session.unitName}`}
          </p>
          <h1 className="text-2xl lg:text-3xl font-semibold tracking-tight text-white">
            {isOfficial
              ? 'Government Hazard & Report Command'
              : `Report Road Hazards, ${session.unitName}`}
          </h1>
          <p className="text-sm text-zinc-400 mt-1 max-w-2xl">
            {isOfficial
              ? 'Review incoming citizen and dashcam reports, inspect GPS-pinned road evidence, prioritize repair crews, and close resolved work orders.'
              : 'Point your live camera or upload dashcam footage to detect potholes and road damage automatically, then submit verified reports to city officials.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {isOfficial ? (
            <>
              <button
                type="button"
                onClick={onDownloadPriorityPdf}
                className="h-10 px-4 rounded-lg bg-[#141418] hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-200 flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 text-zinc-400" />
                <span>Priority PDF</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="h-10 px-4 rounded-lg bg-amber-600 hover:bg-amber-500 text-zinc-950 text-sm font-semibold flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer"
              >
                <ClipboardList className="w-4 h-4" />
                <span>
                  Review Reports
                  {awaitingReviewReports.length > 0 ? ` (${awaitingReviewReports.length})` : ''}
                </span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="h-10 px-4 rounded-lg bg-[#141418] hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-200 flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer"
              >
                <FileCheck2 className="w-4 h-4 text-zinc-400" />
                <span>Submit Report</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('capture')}
                className="h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                <span>Start Live Capture</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* 4 Core KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-[#111114] border border-zinc-800/80">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-zinc-400">
              {isOfficial ? 'Total Roads Inspected' : 'Road Runs Recorded'}
            </span>
            <Route className="w-4 h-4 text-zinc-500" />
          </div>
          <div className="text-3xl font-semibold font-mono tabular-nums text-white">
            {inspections.length}
          </div>
          <p className="text-xs text-zinc-500 mt-1.5 font-mono tabular-nums">
            {inspections.reduce((acc, i) => acc + i.distanceKm, 0).toFixed(1)} km total corridor coverage
          </p>
        </div>

        <div className="p-5 rounded-xl bg-[#111114] border border-zinc-800/80">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-zinc-400">Hazards Detected</span>
            <AlertTriangle
              className={`w-4 h-4 ${isOfficial ? 'text-amber-400' : 'text-blue-400'}`}
            />
          </div>
          <div className="text-3xl font-semibold font-mono tabular-nums text-white">
            {hazards.length}
          </div>
          <p className="text-xs text-zinc-500 mt-1.5">
            {isOfficial
              ? 'Logged across all municipal & citizen feeds'
              : 'Captured from camera, video, and dashcam scans'}
          </p>
        </div>

        <div className="p-5 rounded-xl bg-[#111114] border border-zinc-800/80">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-zinc-400">High-Severity Hazards</span>
            <ShieldAlert className="w-4 h-4 text-red-400" />
          </div>
          <div className="text-3xl font-semibold font-mono tabular-nums text-red-400">
            {highSeverityCount}
          </div>
          <p className="text-xs text-zinc-500 mt-1.5">
            Flagged for urgent road crew attention
          </p>
        </div>

        <div className="p-5 rounded-xl bg-[#111114] border border-zinc-800/80">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-zinc-400">
              {isOfficial ? 'Official Reports Filed' : 'Pending Repairs'}
            </span>
            <Wrench className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-3xl font-semibold font-mono tabular-nums text-amber-400">
            {isOfficial ? reports.length : pendingRepairsCount}
          </div>
          <p className="text-xs text-zinc-500 mt-1.5">
            {isOfficial
              ? `${awaitingReviewReports.length} awaiting authority review`
              : 'Awaiting official review or road crew repair'}
          </p>
        </div>
      </div>

      {/* Quick Actions — Tailored per Portal Role */}
      <div>
        <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-500 mb-3">
          {isOfficial ? 'Authority Workflows' : 'Citizen Reporting Steps'}
        </h2>
        {isOfficial ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-left p-5 rounded-xl bg-[#111114] hover:bg-[#161511] border border-zinc-800/80 hover:border-amber-700/60 transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="w-9 h-9 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center">
                  <ClipboardList className="w-4 h-4 text-amber-400" />
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-600 group-hover:text-amber-400 transition-colors" />
              </div>
              <div className="text-sm font-semibold text-white">Review Official Reports</div>
              <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                Open submitted citizen dossiers, assign maintenance crews, and mark work resolved.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="text-left p-5 rounded-xl bg-[#111114] hover:bg-[#161511] border border-zinc-800/80 hover:border-zinc-700 transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="w-9 h-9 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center">
                  <MapIcon className="w-4 h-4 text-emerald-400" />
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-600 group-hover:text-zinc-300 transition-colors" />
              </div>
              <div className="text-sm font-semibold text-white">Municipal Hazard Map</div>
              <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                Inspect all citywide GPS pins by severity and resolve repairs directly on the map.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('inbox')}
              className="text-left p-5 rounded-xl bg-[#111114] hover:bg-[#161511] border border-zinc-800/80 hover:border-zinc-700 transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="w-9 h-9 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center">
                  <Inbox className="w-4 h-4 text-amber-300" />
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-600 group-hover:text-zinc-300 transition-colors" />
              </div>
              <div className="text-sm font-semibold text-white">All Detections &amp; History</div>
              <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                Browse every detected hazard record, edit status, and audit corridor inspection runs.
              </p>
            </button>

            <button
              type="button"
              onClick={onDownloadPriorityPdf}
              className="text-left p-5 rounded-xl bg-[#111114] hover:bg-[#161511] border border-zinc-800/80 hover:border-zinc-700 transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="w-9 h-9 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center">
                  <Download className="w-4 h-4 text-zinc-200" />
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-600 group-hover:text-zinc-300 transition-colors" />
              </div>
              <div className="text-sm font-semibold text-white">Export Work Order PDF</div>
              <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                Download a priority-ranked repair schedule PDF for municipal road crews.
              </p>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => onNavigate('capture')}
              className="text-left p-5 rounded-xl bg-[#111114] hover:bg-[#151519] border border-zinc-800/80 hover:border-blue-700/60 transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="w-9 h-9 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center">
                  <Video className="w-4 h-4 text-blue-400" />
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-600 group-hover:text-blue-400 transition-colors" />
              </div>
              <div className="text-sm font-semibold text-white">1. Capture Road Live</div>
              <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                Detect potholes and hazards automatically from your live camera or uploaded MP4 video.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('inbox')}
              className="text-left p-5 rounded-xl bg-[#111114] hover:bg-[#151519] border border-zinc-800/80 hover:border-zinc-700 transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="w-9 h-9 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center">
                  <Inbox className="w-4 h-4 text-amber-400" />
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-600 group-hover:text-zinc-300 transition-colors" />
              </div>
              <div className="text-sm font-semibold text-white">2. Review My Inbox</div>
              <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                Inspect detected photos, GPS tags, and confidence scores stored from your scans.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-left p-5 rounded-xl bg-[#111114] hover:bg-[#151519] border border-zinc-800/80 hover:border-zinc-700 transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="w-9 h-9 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center">
                  <FileCheck2 className="w-4 h-4 text-zinc-200" />
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-600 group-hover:text-zinc-300 transition-colors" />
              </div>
              <div className="text-sm font-semibold text-white">3. Submit to Officials</div>
              <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                Send selected road hazards directly to city authorities and track their response.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="text-left p-5 rounded-xl bg-[#111114] hover:bg-[#151519] border border-zinc-800/80 hover:border-zinc-700 transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="w-9 h-9 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center">
                  <MapIcon className="w-4 h-4 text-emerald-400" />
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-600 group-hover:text-zinc-300 transition-colors" />
              </div>
              <div className="text-sm font-semibold text-white">Public Hazard Map</div>
              <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                View reported hazards and completed repairs across neighborhood streets.
              </p>
            </button>
          </div>
        )}
      </div>

      {/* Maintenance Priority List + Live Inbuilt Map Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl bg-[#111114] border border-zinc-800/80 overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-zinc-800/80 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Maintenance Priority List</h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Ranked by severity, AI confidence, and unresolved repair status
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('inbox')}
              className={`text-xs whitespace-nowrap cursor-pointer ${
                isOfficial
                  ? 'text-amber-400 hover:text-amber-300'
                  : 'text-blue-400 hover:text-blue-300'
              }`}
            >
              View all
            </button>
          </div>

          <div className="divide-y divide-zinc-800/70">
            {maintenancePriorityList.length === 0 ? (
              <div className="p-8 text-center text-sm text-zinc-500">
                No unresolved maintenance items in queue.
              </div>
            ) : (
              maintenancePriorityList.map((hazard, idx) => (
                <div
                  key={hazard.id}
                  onClick={() => onSelectHazardInInbox(hazard)}
                  className="px-5 py-3.5 hover:bg-zinc-900/50 transition-colors flex items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="w-6 h-6 rounded-md bg-zinc-900 border border-zinc-800 flex items-center justify-center text-xs font-mono tabular-nums text-zinc-400 shrink-0">
                      {idx + 1}
                    </span>
                    <ResilientImage
                      src={hazard.imageUrl}
                      alt={hazard.type}
                      className="w-12 h-9 rounded object-cover border border-zinc-800 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-zinc-100 truncate">
                        {hazard.type} — {hazard.roadName}
                      </div>
                      <div className="text-xs text-zinc-500 mt-0.5 flex items-center gap-2 font-mono tabular-nums">
                        <span>{hazard.id}</span>
                        <span>·</span>
                        <span>{hazard.confidence}% conf</span>
                        <span>·</span>
                        <span>Priority {hazard.priorityScore}/100</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <SeverityIndicator severity={hazard.severity} />
                    <StatusIndicator status={hazard.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Live Inbuilt Map Preview */}
        <div className="lg:col-span-5 rounded-xl bg-[#111114] border border-zinc-800/80 overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-zinc-800/80 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Inbuilt Hazard Map</h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Click any pin to inspect geospatial coordinates
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className={`text-xs whitespace-nowrap cursor-pointer ${
                isOfficial
                  ? 'text-amber-400 hover:text-amber-300'
                  : 'text-blue-400 hover:text-blue-300'
              }`}
            >
              Expand map
            </button>
          </div>
          <div className="p-4 flex-1 flex flex-col">
            <HazardGoogleMap
              hazards={hazards}
              heightClassName="h-[290px]"
              onSelectHazard={onSelectHazardOnMap}
              onOpenInInbox={onSelectHazardInInbox}
            />
          </div>
        </div>
      </div>

      {/* Hazard Category & Resolution Summary Strip */}
      <div className="p-5 rounded-xl bg-[#111114] border border-zinc-800/80 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white">Road Damage Breakdown</h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Distribution across detected hazard classes and completed municipal repairs
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums text-zinc-300">
            {repairedCount} of {hazards.length} repaired (
            {hazards.length > 0 ? Math.round((repairedCount / hazards.length) * 100) : 0}%)
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {categoryBreakdown.map(({ cat, count, pct }) => (
            <div key={cat} className="p-3 rounded-lg bg-[#09090b] border border-zinc-800/80 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-zinc-300 truncate">{cat}</span>
                <span className="font-mono tabular-nums text-white font-semibold">{count}</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-zinc-900 overflow-hidden">
                <div
                  className={`h-full rounded-full ${isOfficial ? 'bg-amber-500' : 'bg-blue-500'}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Feed: Incoming Official Reports for Officials vs Recent Inbox Detections for Citizens */}
      {isOfficial ? (
        <div className="rounded-xl bg-[#111114] border border-zinc-800/80 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-zinc-800/80 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">
              Incoming Submitted Official Reports ({reports.length})
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs text-amber-400 hover:text-amber-300 cursor-pointer"
            >
              Open Reports Queue
            </button>
          </div>
          <div className="divide-y divide-zinc-800/70">
            {reports.map((rep) => (
              <button
                key={rep.id}
                type="button"
                onClick={() => onSelectReportForReview(rep)}
                className="w-full px-5 py-3.5 hover:bg-zinc-900/50 transition-colors flex items-center justify-between gap-4 text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <FileText className="w-4 h-4 text-amber-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm text-zinc-100 font-medium truncate">
                      {rep.referenceNumber} — {rep.department}
                    </div>
                    <div className="text-xs text-zinc-500 mt-0.5 truncate">
                      From {rep.reporterContact} · {rep.hazardIds.length} hazard(s) ·{' '}
                      {new Date(rep.submittedAt).toLocaleString()}
                    </div>
                  </div>
                </div>
                <span
                  className={`text-xs font-medium shrink-0 ${
                    rep.status === 'Resolved'
                      ? 'text-emerald-400'
                      : rep.status === 'Dispatched'
                        ? 'text-amber-400'
                        : 'text-blue-400'
                  }`}
                >
                  {rep.status}
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-xl bg-[#111114] border border-zinc-800/80 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-zinc-800/80 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Recent Inbox Activity</h2>
            <button
              type="button"
              onClick={() => onNavigate('inbox')}
              className="text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
            >
              Open My Inbox
            </button>
          </div>
          <div className="divide-y divide-zinc-800/70">
            {recentActivity.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectHazardInInbox(item)}
                className="w-full px-5 py-3 hover:bg-zinc-900/50 transition-colors flex items-center justify-between gap-4 text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <ResilientImage
                    src={item.imageUrl}
                    alt={item.type}
                    className="w-11 h-8 rounded object-cover border border-zinc-800 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-sm text-zinc-200 font-medium truncate">
                      Inbox {item.inboxIndex} — {item.type} — {item.roadName}
                    </div>
                    <div className="text-xs text-zinc-500 font-mono tabular-nums mt-0.5">
                      {new Date(item.capturedAt).toLocaleString()} · {item.lat.toFixed(4)},{' '}
                      {item.lng.toFixed(4)}
                    </div>
                  </div>
                </div>
                <StatusIndicator status={item.status} />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
