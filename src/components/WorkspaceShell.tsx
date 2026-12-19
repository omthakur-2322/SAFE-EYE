import React, { useState } from 'react';
import {
  LayoutDashboard,
  Video,
  Map as MapIcon,
  Inbox,
  FileCheck2,
  LogOut,
  Menu,
  X,
  Download,
  Landmark,
  Camera,
  ArrowLeftRight,
  ClipboardList,
} from 'lucide-react';
import type { AppView, OperatorSession, PortalRole } from '../types.ts';

interface WorkspaceShellProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  session: OperatorSession;
  onSwitchRole: (nextRole: PortalRole) => void;
  onSignOut: () => void;
  pendingCount: number;
  dispatchedReportsCount: number;
  quotaExceeded: boolean;
  onExportFullPdf: () => void;
  children: React.ReactNode;
}

export const WorkspaceShell: React.FC<WorkspaceShellProps> = ({
  activeView,
  onNavigate,
  session,
  onSwitchRole,
  onSignOut,
  pendingCount,
  dispatchedReportsCount,
  quotaExceeded,
  onExportFullPdf,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isOfficial = session.portalRole === 'official';

  const navItems: Array<{
    id: AppView;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = isOfficial
    ? [
        { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
        {
          id: 'reports',
          label: 'Official Reports',
          icon: ClipboardList,
          badge: dispatchedReportsCount,
        },
        { id: 'map', label: 'Hazard Map', icon: MapIcon },
        { id: 'inbox', label: 'All Hazards', icon: Inbox, badge: pendingCount },
      ]
    : [
        { id: 'dashboard', label: 'Citizen Home', icon: LayoutDashboard },
        { id: 'capture', label: 'Capture', icon: Video },
        { id: 'map', label: 'Hazard Map', icon: MapIcon },
        { id: 'inbox', label: 'My Inbox', icon: Inbox, badge: pendingCount },
        { id: 'reports', label: 'Submit Report', icon: FileCheck2 },
      ];

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col">
      {quotaExceeded && (
        <div className="bg-amber-950/90 border-b border-amber-700/60 text-amber-200 px-4 py-2 text-xs text-center sticky top-0 z-50">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-100 hover:text-white"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Top Charcoal Workspace Header — Strictly 3 Zones */}
      <header
        className={`sticky top-0 z-40 h-14 backdrop-blur-md border-b px-4 lg:px-6 flex items-center justify-between gap-8 ${
          isOfficial
            ? 'bg-[#12100c]/95 border-amber-900/50'
            : 'bg-[#0c0e13]/95 border-zinc-800/80'
        }`}
      >
        {/* Zone 1: Single-line Wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden p-1.5 rounded-md border border-zinc-800 text-zinc-400 hover:text-zinc-100"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="text-base font-semibold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2"
          >
            {isOfficial ? (
              <Landmark className="w-4 h-4 text-amber-400 shrink-0" />
            ) : (
              <Camera className="w-4 h-4 text-blue-400 shrink-0" />
            )}
            <span>SAFE EYE</span>
          </button>
        </div>

        {/* Zone 2: Single-line Role-Specific Navigation */}
        <nav className="hidden md:flex items-center gap-1 bg-[#141418] p-1 rounded-lg border border-zinc-800/80">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`h-8 px-3 rounded-md text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? isOfficial
                      ? 'bg-amber-600/20 text-amber-200 border border-amber-500/40'
                      : 'bg-blue-600/20 text-blue-200 border border-blue-500/40'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/40 border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className={`ml-0.5 font-mono text-[11px] tabular-nums ${
                      isOfficial ? 'text-amber-400' : 'text-blue-400'
                    }`}
                  >
                    ({item.badge})
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          {isOfficial ? (
            <button
              type="button"
              onClick={onExportFullPdf}
              className="h-8 px-3.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-zinc-950 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Work Order PDF</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('capture')}
              className="h-8 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Video className="w-3.5 h-3.5" />
              <span>Capture Road</span>
            </button>
          )}
        </div>
      </header>

      {/* Distinct Portal Identity Strip Below Header (Makes Citizen vs Government Official Unmistakable) */}
      <div
        className={`border-b px-4 lg:px-6 py-2 ${
          isOfficial
            ? 'bg-amber-950/20 border-amber-900/40'
            : 'bg-blue-950/15 border-zinc-800/70'
        }`}
      >
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <span
              className={`font-semibold whitespace-nowrap ${
                isOfficial ? 'text-amber-400' : 'text-blue-400'
              }`}
            >
              {isOfficial ? 'Government Official Interface' : 'Citizen Reporting Interface'}
            </span>
            <span className="text-zinc-600" aria-hidden="true">
              ·
            </span>
            <span className="text-zinc-300 truncate">
              {isOfficial
                ? `${session.department || 'City Public Works'} (${session.unitName})`
                : `${session.unitName} · Capture & Report Road Hazards`}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onSwitchRole(isOfficial ? 'citizen' : 'official')}
              className="h-7 px-2.5 rounded-md bg-[#141418] hover:bg-zinc-800 border border-zinc-700/80 text-[11px] font-medium text-zinc-200 flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <ArrowLeftRight className="w-3 h-3 text-zinc-400" />
              <span>
                {isOfficial ? 'Switch to Normal User View' : 'Switch to Official Console'}
              </span>
            </button>

            <button
              type="button"
              onClick={onSignOut}
              className="h-7 px-2.5 rounded-md bg-[#141418] hover:bg-zinc-800 border border-zinc-800 text-[11px] text-zinc-400 hover:text-zinc-100 flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
            >
              <LogOut className="w-3 h-3" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-[#111114] border-b border-zinc-800 px-4 py-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full h-9 px-3 rounded-md text-xs font-medium flex items-center justify-between ${
                  isActive
                    ? 'bg-zinc-800 text-white'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/40'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Icon className="w-4 h-4" />
                  {item.label}
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className={`font-mono tabular-nums ${
                      isOfficial ? 'text-amber-400' : 'text-blue-400'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 lg:px-6 py-6">{children}</main>

      {/* Minimal Charcoal Footer */}
      <footer className="border-t border-zinc-800/80 bg-[#09090b] px-4 lg:px-6 py-4">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-zinc-500">
          <span>
            {isOfficial
              ? 'SAFE EYE · Municipal Road Authority & Maintenance Operations'
              : 'SAFE EYE · Citizen Road Hazard Capture & Reporting'}
          </span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="hover:text-zinc-300 transition-colors cursor-pointer"
            >
              Hazard Map
            </button>
            <button
              type="button"
              onClick={() => onNavigate('inbox')}
              className="hover:text-zinc-300 transition-colors cursor-pointer"
            >
              {isOfficial ? 'All Detections & History' : 'My Inbox'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="hover:text-zinc-300 transition-colors cursor-pointer"
            >
              {isOfficial ? 'Official Reports Queue' : 'Submit Official Report'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
