import React, { useMemo, useState } from 'react';
import {
  MapPin,
  Filter,
  CheckCircle2,
  ExternalLink,
  SlidersHorizontal,
  Wrench,
} from 'lucide-react';
import type { HazardRecord, HazardStatus, HazardType, PortalRole, SeverityLevel } from '../types.ts';
import { HazardGoogleMap } from './HazardGoogleMap.tsx';
import { SeverityIndicator, StatusIndicator } from './HazardBadge.tsx';
import { ResilientImage } from './ResilientImage.tsx';

interface HazardMapViewProps {
  portalRole: PortalRole;
  hazards: HazardRecord[];
  initialSelectedId?: string | null;
  onOpenInInbox: (hazard: HazardRecord) => void;
  onUpdateStatus: (id: string, status: HazardStatus) => Promise<void>;
}

export const HazardMapView: React.FC<HazardMapViewProps> = ({
  portalRole,
  hazards,
  initialSelectedId,
  onOpenInInbox,
  onUpdateStatus,
}) => {
  const isOfficial = portalRole === 'official';
  const [severityFilter, setSeverityFilter] = useState<'All' | SeverityLevel>('All');
  const [typeFilter, setTypeFilter] = useState<'All' | HazardType>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | HazardStatus>('All');
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSelectedId ?? hazards[0]?.id ?? null
  );

  const filteredHazards = useMemo(
    () =>
      hazards.filter((h) => {
        if (severityFilter !== 'All' && h.severity !== severityFilter) return false;
        if (typeFilter !== 'All' && h.type !== typeFilter) return false;
        if (statusFilter !== 'All' && h.status !== statusFilter) return false;
        return true;
      }),
    [hazards, severityFilter, typeFilter, statusFilter]
  );

  const selectedHazard = useMemo(
    () =>
      filteredHazards.find((h) => h.id === selectedId) ??
      filteredHazards[0] ??
      null,
    [filteredHazards, selectedId]
  );

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Interactive Hazard Map</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Geospatial overview of detected road damage pinned by GPS coordinates and severity classification.
          </p>
        </div>

        {/* Map Severity Legend */}
        <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-400 bg-[#111114] border border-zinc-800/80 rounded-lg px-3.5 py-2">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" /> High Severity
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-600 inline-block" /> Medium Severity
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" /> Low Severity
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-zinc-600 inline-block" /> Repaired
          </span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="p-4 rounded-xl bg-[#111114] border border-zinc-800/80 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
        <div>
          <label className="block text-[11px] font-medium text-zinc-400 mb-1">Severity Filter</label>
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as 'All' | SeverityLevel)}
            className="w-full h-9 px-3 rounded-lg bg-[#09090b] border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-blue-500"
          >
            <option value="All">All Severities</option>
            <option value="High">High Severity</option>
            <option value="Medium">Medium Severity</option>
            <option value="Low">Low Severity</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-zinc-400 mb-1">Hazard Category</label>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'All' | HazardType)}
            className="w-full h-9 px-3 rounded-lg bg-[#09090b] border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-blue-500"
          >
            <option value="All">All Categories</option>
            <option value="Pothole">Pothole</option>
            <option value="Cracked Surface">Cracked Surface</option>
            <option value="Damaged Road Edge">Damaged Road Edge</option>
            <option value="Standing Water">Standing Water</option>
            <option value="Debris / Obstacle">Debris / Obstacle</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-zinc-400 mb-1">Workflow Status</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | HazardStatus)}
            className="w-full h-9 px-3 rounded-lg bg-[#09090b] border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-blue-500"
          >
            <option value="All">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Needs Review">Needs Review</option>
            <option value="Submitted">Submitted</option>
            <option value="Repaired">Repaired</option>
          </select>
        </div>

        <div className="flex items-center justify-between h-9 px-3 rounded-lg bg-[#09090b] border border-zinc-800 text-xs text-zinc-400">
          <span className="flex items-center gap-1.5">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Visible Pins
          </span>
          <span className="font-mono tabular-nums text-white font-semibold">
            {filteredHazards.length} / {hazards.length}
          </span>
        </div>
      </div>

      {/* Main Split Map + Selected Pin Details */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8">
          <HazardGoogleMap
            hazards={filteredHazards}
            selectedHazardId={selectedHazard?.id ?? null}
            onSelectHazard={(h) => setSelectedId(h.id)}
            heightClassName="h-[540px]"
            showInfoWindow={true}
            onOpenInInbox={onOpenInInbox}
          />
        </div>

        <div className="lg:col-span-4 flex flex-col gap-4">
          {/* Selected Hazard Evidence Card */}
          {selectedHazard ? (
            <div className="p-4 rounded-xl bg-[#111114] border border-zinc-800/80 space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-zinc-400">{selectedHazard.id}</span>
                <SeverityIndicator severity={selectedHazard.severity} />
              </div>

              <div className="relative rounded-lg overflow-hidden border border-zinc-800 bg-black">
                <ResilientImage
                  src={selectedHazard.imageUrl}
                  alt={selectedHazard.type}
                  className="w-full h-44 object-cover"
                />
                <div
                  className="absolute border-2 border-blue-400 bg-blue-500/10 pointer-events-none"
                  style={{
                    left: `${selectedHazard.boundingBox.x}%`,
                    top: `${selectedHazard.boundingBox.y}%`,
                    width: `${selectedHazard.boundingBox.width}%`,
                    height: `${selectedHazard.boundingBox.height}%`,
                  }}
                >
                  <span className="absolute -top-5 left-0 px-1.5 py-0.5 text-[10px] font-mono bg-blue-600 text-white whitespace-nowrap rounded-xs">
                    {selectedHazard.type} · {selectedHazard.confidence}%
                  </span>
                </div>
              </div>

              <div>
                <h3 className="text-base font-semibold text-white">{selectedHazard.type}</h3>
                <p className="text-xs text-zinc-400 flex items-center gap-1.5 mt-1">
                  <MapPin className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                  <span>{selectedHazard.roadName}</span>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs bg-[#09090b] p-3 rounded-lg border border-zinc-800/80">
                <div>
                  <span className="text-zinc-500 block">Coordinates</span>
                  <span className="font-mono tabular-nums text-zinc-200">
                    {selectedHazard.lat.toFixed(4)}, {selectedHazard.lng.toFixed(4)}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 block">Status</span>
                  <StatusIndicator status={selectedHazard.status} />
                </div>
              </div>

              <p className="text-xs text-zinc-400 leading-relaxed">{selectedHazard.inspectorNotes}</p>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenInInbox(selectedHazard)}
                  className={`flex-1 h-9 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    isOfficial
                      ? 'bg-amber-600 hover:bg-amber-500 text-zinc-950 font-semibold'
                      : 'bg-blue-600 hover:bg-blue-500 text-white'
                  }`}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{isOfficial ? 'Inspect & Triage' : 'View in My Inbox'}</span>
                </button>
                {isOfficial && selectedHazard.status !== 'Repaired' && (
                  <button
                    type="button"
                    onClick={() => onUpdateStatus(selectedHazard.id, 'Repaired')}
                    className="h-9 px-3 rounded-lg bg-[#16161a] hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-emerald-400 flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Mark Repaired</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="p-8 rounded-xl bg-[#111114] border border-zinc-800/80 text-center text-sm text-zinc-500">
              <Filter className="w-5 h-5 mx-auto mb-2 text-zinc-600" />
              No hazards match the selected filters.
            </div>
          )}

          {/* Corridor Coordinate List */}
          <div className="rounded-xl bg-[#111114] border border-zinc-800/80 overflow-hidden flex-1">
            <div className="px-4 py-3 border-b border-zinc-800/80 flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-200">Geotagged Hazards</span>
              <Wrench className="w-3.5 h-3.5 text-zinc-500" />
            </div>
            <div className="max-h-[210px] overflow-y-auto divide-y divide-zinc-800/70">
              {filteredHazards.map((item) => {
                const active = selectedHazard?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`w-full px-4 py-2.5 text-left transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                      active ? 'bg-zinc-800/70' : 'hover:bg-zinc-900/50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-zinc-200 truncate">
                        {item.type} · {item.roadName}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-zinc-500">
                        {item.lat.toFixed(4)}, {item.lng.toFixed(4)}
                      </div>
                    </div>
                    <SeverityIndicator severity={item.severity} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
