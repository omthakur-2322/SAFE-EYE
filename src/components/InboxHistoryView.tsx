import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  MapPin,
  Trash2,
  CheckCircle2,
  Send,
  History,
  Inbox as InboxIcon,
  Eye,
  Download,
  Edit3,
  Save,
} from 'lucide-react';
import type {
  HazardRecord,
  HazardStatus,
  HazardType,
  InspectionRecord,
  PortalRole,
  SeverityLevel,
} from '../types.ts';
import { SeverityIndicator, StatusIndicator } from './HazardBadge.tsx';
import { ResilientImage } from './ResilientImage.tsx';

interface InboxHistoryViewProps {
  portalRole: PortalRole;
  hazards: HazardRecord[];
  inspections: InspectionRecord[];
  initialSelectedHazardId?: string | null;
  onUpdateHazard: (id: string, patch: Partial<HazardRecord>) => Promise<void>;
  onDeleteHazard: (id: string) => Promise<void>;
  onSelectForSubmission: (hazardId: string) => void;
  onLocateOnMap: (hazard: HazardRecord) => void;
  onDownloadInspectionPdf: (inspection: InspectionRecord) => void;
}

export const InboxHistoryView: React.FC<InboxHistoryViewProps> = ({
  portalRole,
  hazards,
  inspections,
  initialSelectedHazardId,
  onUpdateHazard,
  onDeleteHazard,
  onSelectForSubmission,
  onLocateOnMap,
  onDownloadInspectionPdf,
}) => {
  const isOfficial = portalRole === 'official';
  const [subTab, setSubTab] = useState<'inbox' | 'history'>('inbox');
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'All' | HazardType>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | HazardStatus>('All');
  const [sortBy, setSortBy] = useState<'newest' | 'priority' | 'confidence'>('newest');
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSelectedHazardId ?? hazards[0]?.id ?? null
  );
  const [showOverlayBox, setShowOverlayBox] = useState(true);
  const [isEditing, setIsEditing] = useState(false);

  const [editSeverity, setEditSeverity] = useState<SeverityLevel>('High');
  const [editStatus, setEditStatus] = useState<HazardStatus>('Pending');
  const [editNotes, setEditNotes] = useState('');

  useEffect(() => {
    if (initialSelectedHazardId) {
      setSelectedId(initialSelectedHazardId);
      setSubTab('inbox');
    }
  }, [initialSelectedHazardId]);

  const filteredHazards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = hazards.filter((h) => {
      if (typeFilter !== 'All' && h.type !== typeFilter) return false;
      if (statusFilter !== 'All' && h.status !== statusFilter) return false;
      if (!q) return true;
      return (
        h.roadName.toLowerCase().includes(q) ||
        h.type.toLowerCase().includes(q) ||
        h.id.toLowerCase().includes(q) ||
        `inbox ${h.inboxIndex}`.includes(q)
      );
    });

    if (sortBy === 'priority') {
      return [...list].sort((a, b) => b.priorityScore - a.priorityScore);
    }
    if (sortBy === 'confidence') {
      return [...list].sort((a, b) => b.confidence - a.confidence);
    }
    return [...list].sort(
      (a, b) => new Date(b.capturedAt).getTime() - new Date(a.capturedAt).getTime()
    );
  }, [hazards, searchQuery, typeFilter, statusFilter, sortBy]);

  const selectedHazard = useMemo(
    () =>
      filteredHazards.find((h) => h.id === selectedId) ??
      filteredHazards[0] ??
      null,
    [filteredHazards, selectedId]
  );

  useEffect(() => {
    if (selectedHazard) {
      setEditSeverity(selectedHazard.severity);
      setEditStatus(selectedHazard.status);
      setEditNotes(selectedHazard.inspectorNotes);
      setIsEditing(false);
    }
  }, [selectedHazard?.id]);

  const handleSaveEdits = async () => {
    if (!selectedHazard) return;
    await onUpdateHazard(selectedHazard.id, {
      severity: editSeverity,
      status: editStatus,
      inspectorNotes: editNotes,
    });
    setIsEditing(false);
  };

  return (
    <div className="space-y-5">
      {/* Header + Inbox / Inspection History Segmented Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            {subTab === 'inbox'
              ? isOfficial
                ? 'All Reported Hazards'
                : 'My Hazard Inbox'
              : isOfficial
                ? 'Municipal Inspection History'
                : 'My Inspection Runs'}
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            {subTab === 'inbox'
              ? isOfficial
                ? 'Audit every citizen and unit detection, update repair status, and prioritize crew dispatch.'
                : 'Search, review, and edit your captured road hazards before submitting to government officials.'
              : 'Records of previously inspected road corridors, frames analyzed, and hazard counts.'}
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-lg bg-[#141418] border border-zinc-800/80 self-start">
          <button
            type="button"
            onClick={() => setSubTab('inbox')}
            className={`h-8 px-3 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
              subTab === 'inbox' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <InboxIcon className="w-3.5 h-3.5" />
            <span>Hazard Inbox ({hazards.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('history')}
            className={`h-8 px-3 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
              subTab === 'history' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Inspection History ({inspections.length})</span>
          </button>
        </div>
      </div>

      {subTab === 'inbox' ? (
        <>
          {/* Filter Bar matching Screenshot Screen 4 */}
          <div className="p-4 rounded-xl bg-[#111114] border border-zinc-800/80 grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5">
              <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                Search Reports
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search road, hazard, or inbox #..."
                  className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#09090b] border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                Hazard Type
              </label>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'All' | HazardType)}
                className="w-full h-9 px-2.5 rounded-lg bg-[#09090b] border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-blue-500"
              >
                <option value="All">All Types</option>
                <option value="Pothole">Pothole</option>
                <option value="Cracked Surface">Cracked Surface</option>
                <option value="Damaged Road Edge">Damaged Road Edge</option>
                <option value="Standing Water">Standing Water</option>
                <option value="Debris / Obstacle">Debris / Obstacle</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] font-medium text-zinc-400 mb-1">Status</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'All' | HazardStatus)}
                className="w-full h-9 px-2.5 rounded-lg bg-[#09090b] border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-blue-500"
              >
                <option value="All">All Statuses</option>
                <option value="Pending">Pending</option>
                <option value="Needs Review">Needs Review</option>
                <option value="Submitted">Submitted</option>
                <option value="Repaired">Repaired</option>
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="block text-[11px] font-medium text-zinc-400 mb-1">Sort By</label>
              <select
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as 'newest' | 'priority' | 'confidence')
                }
                className="w-full h-9 px-2.5 rounded-lg bg-[#09090b] border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-blue-500"
              >
                <option value="newest">Newest First</option>
                <option value="priority">Maintenance Priority</option>
                <option value="confidence">Highest Confidence</option>
              </select>
            </div>
          </div>

          {/* Master-Detail Split Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left Master List */}
            <div className="lg:col-span-6 space-y-2.5 max-h-[680px] overflow-y-auto pr-1">
              {filteredHazards.length === 0 ? (
                <div className="p-10 rounded-xl bg-[#111114] border border-zinc-800/80 text-center text-sm text-zinc-500">
                  No hazard records match your search filters.
                </div>
              ) : (
                filteredHazards.map((item) => {
                  const isSelected = selectedHazard?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`w-full text-left p-4 rounded-xl border transition-colors flex items-start gap-4 cursor-pointer ${
                        isSelected
                          ? 'bg-[#16161b] border-blue-500/60'
                          : 'bg-[#111114] border-zinc-800/80 hover:border-zinc-700'
                      }`}
                    >
                      <ResilientImage
                        src={item.imageUrl}
                        alt={item.type}
                        className="w-24 h-16 rounded-lg object-cover border border-zinc-800 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono text-zinc-500">
                            Inbox {item.inboxIndex} · {item.id}
                          </span>
                          <StatusIndicator status={item.status} />
                        </div>
                        <div className="text-sm font-semibold text-white mt-0.5 truncate">
                          {item.type}
                        </div>
                        <div className="text-xs text-zinc-400 truncate mt-0.5">
                          {item.roadName}
                        </div>
                        <div className="flex items-center justify-between mt-2 pt-2 border-t border-zinc-800/70 text-[11px]">
                          <SeverityIndicator severity={item.severity} />
                          <span className="font-mono tabular-nums text-zinc-500">
                            {item.confidence}% confidence
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Right Detail Inspector */}
            <div className="lg:col-span-6">
              {selectedHazard ? (
                <div className="p-5 rounded-xl bg-[#111114] border border-zinc-800/80 space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <span className="text-xs font-mono text-zinc-500">
                        Inbox {selectedHazard.inboxIndex} · {selectedHazard.id}
                      </span>
                      <h2 className="text-xl font-semibold text-white mt-0.5">
                        {selectedHazard.type}
                      </h2>
                    </div>
                    <StatusIndicator status={selectedHazard.status} />
                  </div>

                  {/* Captured Image + Bounding Box Toggle */}
                  <div className="relative rounded-lg overflow-hidden border border-zinc-800 bg-black">
                    <ResilientImage
                      src={selectedHazard.imageUrl}
                      alt={`${selectedHazard.type} evidence`}
                      className="w-full h-56 object-cover"
                    />
                    {showOverlayBox && (
                      <div
                        className="absolute border-2 border-blue-400 bg-blue-500/10 pointer-events-none"
                        style={{
                          left: `${selectedHazard.boundingBox.x}%`,
                          top: `${selectedHazard.boundingBox.y}%`,
                          width: `${selectedHazard.boundingBox.width}%`,
                          height: `${selectedHazard.boundingBox.height}%`,
                        }}
                      >
                        <span className="absolute -top-5 left-0 px-1.5 py-0.5 text-[10px] font-mono bg-blue-600 text-white rounded-xs whitespace-nowrap">
                          {selectedHazard.type} · {selectedHazard.confidence}%
                        </span>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowOverlayBox((prev) => !prev)}
                      className="absolute bottom-2.5 right-2.5 h-7 px-2.5 rounded bg-black/75 border border-zinc-700 text-[11px] text-zinc-200 flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      <span>{showOverlayBox ? 'Hide Box' : 'Show Box'}</span>
                    </button>
                  </div>

                  {/* Structured Metadata */}
                  <div className="grid grid-cols-2 gap-3 p-3.5 rounded-lg bg-[#09090b] border border-zinc-800/80 text-xs">
                    <div>
                      <span className="text-zinc-500 block">Road / Location</span>
                      <span className="text-zinc-100 font-medium mt-0.5 block">
                        {selectedHazard.roadName}
                      </span>
                    </div>
                    <div>
                      <span className="text-zinc-500 block">Date &amp; Time</span>
                      <span className="font-mono tabular-nums text-zinc-200 mt-0.5 block">
                        {new Date(selectedHazard.capturedAt).toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="text-zinc-500 block">GPS Coordinates</span>
                      <button
                        type="button"
                        onClick={() => onLocateOnMap(selectedHazard)}
                        className="font-mono tabular-nums text-blue-400 hover:text-blue-300 mt-0.5 flex items-center gap-1 cursor-pointer"
                      >
                        <MapPin className="w-3 h-3" />
                        <span>
                          {selectedHazard.lat.toFixed(5)}, {selectedHazard.lng.toFixed(5)}
                        </span>
                      </button>
                    </div>
                    <div>
                      <span className="text-zinc-500 block">Detection Info</span>
                      <div className="mt-0.5 flex items-center gap-2">
                        <span className="font-mono tabular-nums text-zinc-200">
                          {selectedHazard.confidence}%
                        </span>
                        <span className="text-zinc-600">·</span>
                        <SeverityIndicator severity={selectedHazard.severity} />
                      </div>
                    </div>
                  </div>

                  {/* Edit or Read Notes */}
                  {isEditing ? (
                    <div className="space-y-3 p-3.5 rounded-lg bg-[#09090b] border border-zinc-800">
                      <div className={isOfficial ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-1'}>
                        <div>
                          <label className="block text-[11px] text-zinc-400 mb-1">
                            Severity Classification
                          </label>
                          <select
                            value={editSeverity}
                            onChange={(e) => setEditSeverity(e.target.value as SeverityLevel)}
                            className="w-full h-8 px-2 rounded bg-[#111114] border border-zinc-800 text-xs text-zinc-200"
                          >
                            <option value="High">High</option>
                            <option value="Medium">Medium</option>
                            <option value="Low">Low</option>
                          </select>
                        </div>
                        {isOfficial && (
                          <div>
                            <label className="block text-[11px] text-zinc-400 mb-1">Status</label>
                            <select
                              value={editStatus}
                              onChange={(e) => setEditStatus(e.target.value as HazardStatus)}
                              className="w-full h-8 px-2 rounded bg-[#111114] border border-zinc-800 text-xs text-zinc-200"
                            >
                              <option value="Pending">Pending</option>
                              <option value="Needs Review">Needs Review</option>
                              <option value="Submitted">Submitted</option>
                              <option value="Repaired">Repaired</option>
                            </select>
                          </div>
                        )}
                      </div>
                      <div>
                        <label className="block text-[11px] text-zinc-400 mb-1">
                          Inspector Notes
                        </label>
                        <textarea
                          rows={3}
                          value={editNotes}
                          onChange={(e) => setEditNotes(e.target.value)}
                          className="w-full p-2.5 rounded bg-[#111114] border border-zinc-800 text-xs text-zinc-100 resize-none"
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setIsEditing(false)}
                          className="h-8 px-3 rounded bg-zinc-800 text-xs text-zinc-300 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveEdits}
                          className="h-8 px-3 rounded bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>Save Changes</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2 text-xs">
                      <div>
                        <span className="text-zinc-500 font-medium block mb-1">Inspector Notes</span>
                        <p className="text-zinc-300 leading-relaxed">
                          {selectedHazard.inspectorNotes}
                        </p>
                      </div>
                      <div>
                        <span className="text-zinc-500 font-medium block mb-1">
                          Recommended Maintenance Action
                        </span>
                        <p className="text-zinc-400">{selectedHazard.recommendedAction}</p>
                      </div>
                    </div>
                  )}

                  {/* Bottom Action Row */}
                  <div className="pt-2 flex flex-wrap items-center gap-2.5">
                    {!isOfficial ? (
                      <button
                        type="button"
                        onClick={() => onSelectForSubmission(selectedHazard.id)}
                        className="flex-1 h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Report to Officials</span>
                      </button>
                    ) : (
                      selectedHazard.status !== 'Repaired' && (
                        <button
                          type="button"
                          onClick={() => onUpdateHazard(selectedHazard.id, { status: 'Repaired' })}
                          className="flex-1 h-9 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Mark Repaired</span>
                        </button>
                      )
                    )}

                    <button
                      type="button"
                      onClick={() => setIsEditing((prev) => !prev)}
                      className="h-9 px-3 rounded-lg bg-[#16161a] hover:bg-zinc-800 border border-zinc-800 text-xs text-zinc-200 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteHazard(selectedHazard.id)}
                      className="h-9 px-3 rounded-lg bg-[#16161a] hover:bg-red-950/70 border border-zinc-800 hover:border-red-800/70 text-xs text-red-400 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-10 rounded-xl bg-[#111114] border border-zinc-800/80 text-center text-sm text-zinc-500">
                  Select a hazard from the inbox list to inspect details.
                </div>
              )}
            </div>
          </div>
        </>
      ) : (
        /* Inspection History Table & Corridor Cards (Feature 9) */
        <div className="rounded-xl bg-[#111114] border border-zinc-800/80 overflow-hidden">
          <div className="px-5 py-4 border-b border-zinc-800/80 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Inspected Road Corridors</h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Complete audit log of recorded video sweeps, live camera passes, and hazard findings
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-zinc-400">
              {inspections.length} runs logged
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-800/80 text-[11px] font-medium uppercase tracking-wider text-zinc-500 bg-[#0e0e11]">
                  <th className="py-3 px-4">Corridor / Road</th>
                  <th className="py-3 px-4">Source</th>
                  <th className="py-3 px-4">Inspected At</th>
                  <th className="py-3 px-4 text-right">Distance</th>
                  <th className="py-3 px-4 text-right">Frames</th>
                  <th className="py-3 px-4 text-right">Hazards</th>
                  <th className="py-3 px-4">Highest Severity</th>
                  <th className="py-3 px-4 text-right">Report</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70 text-xs">
                {inspections.map((insp) => (
                  <tr key={insp.id} className="hover:bg-zinc-900/40 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <ResilientImage
                          src={insp.thumbnailUrl}
                          alt={insp.roadName}
                          className="w-12 h-8 rounded object-cover border border-zinc-800 shrink-0"
                        />
                        <div>
                          <div className="font-medium text-zinc-100">{insp.roadName}</div>
                          <div className="text-[11px] font-mono text-zinc-500">{insp.id}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-zinc-300 whitespace-nowrap">{insp.sourceType}</td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-zinc-400 whitespace-nowrap">
                      {new Date(insp.inspectedAt).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-zinc-300">
                      {insp.distanceKm.toFixed(1)} km
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-zinc-300">
                      {insp.framesAnalyzed}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-white font-semibold">
                      {insp.hazardsDetected}
                    </td>
                    <td className="py-3.5 px-4">
                      <SeverityIndicator severity={insp.highestSeverity} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onDownloadInspectionPdf(insp)}
                        className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded bg-[#16161a] hover:bg-zinc-800 border border-zinc-800 text-[11px] font-medium text-zinc-200 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>PDF</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
