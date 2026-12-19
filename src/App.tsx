import { useCallback, useEffect, useMemo, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import type {
  AppView,
  HazardRecord,
  HazardStatus,
  InspectionRecord,
  OfficialReportSubmission,
  OperatorSession,
  PortalRole,
} from './types.ts';
import { LoginGate } from './components/LoginGate.tsx';
import { WorkspaceShell } from './components/WorkspaceShell.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { CaptureView } from './components/CaptureView.tsx';
import { HazardMapView } from './components/HazardMapView.tsx';
import { InboxHistoryView } from './components/InboxHistoryView.tsx';
import { ReportsView } from './components/ReportsView.tsx';
import { OfficialReportsConsole } from './components/OfficialReportsConsole.tsx';
import { generateHazardPdfReport } from './utils/pdfReport.ts';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
const SESSION_KEY = 'safe_eye_operator_session';

export default function App() {
  const [session, setSession] = useState<OperatorSession | null>(() => {
    try {
      const saved = sessionStorage.getItem(SESSION_KEY);
      if (!saved) return null;
      const parsed = JSON.parse(saved) as Partial<OperatorSession>;
      if (!parsed.operatorId) return null;
      return {
        portalRole: parsed.portalRole === 'official' ? 'official' : 'citizen',
        operatorId: parsed.operatorId,
        unitName: parsed.unitName || parsed.operatorId,
        role: parsed.role || 'Public Road Reporter',
        department: parsed.department,
        signedInAt: parsed.signedInAt || new Date().toISOString(),
      };
    } catch {
      return null;
    }
  });

  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [hazards, setHazards] = useState<HazardRecord[]>([]);
  const [inspections, setInspections] = useState<InspectionRecord[]>([]);
  const [reports, setReports] = useState<OfficialReportSubmission[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const [selectedInboxId, setSelectedInboxId] = useState<string | null>(null);
  const [selectedMapId, setSelectedMapId] = useState<string | null>(null);
  const [preselectedReportHazardId, setPreselectedReportHazardId] = useState<string | null>(null);
  const [selectedOfficialReportId, setSelectedOfficialReportId] = useState<string | null>(null);

  useEffect(() => {
    const onQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const fetchState = useCallback(async () => {
    try {
      setLoadError(null);
      const response = await fetch('/api/state');
      if (!response.ok) {
        throw new Error('Failed to load SAFE EYE inspection records.');
      }
      const data = (await response.json()) as {
        hazards: HazardRecord[];
        inspections: InspectionRecord[];
        reports: OfficialReportSubmission[];
      };
      setHazards(data.hazards || []);
      setInspections(data.inspections || []);
      setReports(data.reports || []);
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : 'Unable to reach backend server.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchState();
  }, [fetchState]);

  const persistSession = (nextSession: OperatorSession) => {
    setSession(nextSession);
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
    } catch {
      // ignore storage errors
    }
  };

  const handleSignIn = (nextSession: OperatorSession) => {
    persistSession(nextSession);
    setActiveView('dashboard');
  };

  const handleSwitchRole = (nextRole: PortalRole) => {
    if (!session) return;
    const switched: OperatorSession =
      nextRole === 'official'
        ? {
            portalRole: 'official',
            operatorId: 'gov-pwd-official',
            unitName: 'Municipal Inspector · Unit 04',
            role: 'Municipal Road Authority Official',
            department: 'City Public Works — Street Maintenance Division',
            signedInAt: new Date().toISOString(),
          }
        : {
            portalRole: 'citizen',
            operatorId: 'citizen-reporter-01',
            unitName: 'Alex Rivera (Citizen)',
            role: 'Public Road Reporter',
            signedInAt: new Date().toISOString(),
          };
    persistSession(switched);
    setActiveView('dashboard');
  };

  const handleSignOut = () => {
    setSession(null);
    setActiveView('dashboard');
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore storage errors
    }
  };

  const handleUpdateHazard = async (id: string, patch: Partial<HazardRecord>) => {
    const response = await fetch(`/api/hazards/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (response.ok) {
      const data = (await response.json()) as {
        state: {
          hazards: HazardRecord[];
          inspections: InspectionRecord[];
          reports: OfficialReportSubmission[];
        };
      };
      setHazards(data.state.hazards);
      setInspections(data.state.inspections);
      setReports(data.state.reports);
    }
  };

  const handleUpdateStatus = async (id: string, status: HazardStatus) => {
    await handleUpdateHazard(id, { status });
  };

  const handleDeleteHazard = async (id: string) => {
    const response = await fetch(`/api/hazards/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (response.ok) {
      const data = (await response.json()) as {
        state: {
          hazards: HazardRecord[];
          inspections: InspectionRecord[];
          reports: OfficialReportSubmission[];
        };
      };
      setHazards(data.state.hazards);
      setInspections(data.state.inspections);
      setReports(data.state.reports);
      if (selectedInboxId === id) {
        setSelectedInboxId(data.state.hazards[0]?.id ?? null);
      }
    }
  };

  const pendingCount = useMemo(
    () => hazards.filter((h) => h.status === 'Pending' || h.status === 'Needs Review').length,
    [hazards]
  );

  const dispatchedReportsCount = useMemo(
    () => reports.filter((r) => r.status === 'Dispatched').length,
    [reports]
  );

  const handleExportFullPdf = () => {
    generateHazardPdfReport({
      title: 'Comprehensive Municipal Road Hazard & Maintenance Priority Summary',
      department: session?.department || 'City Public Works — Street Maintenance Division',
      reporterContact: session
        ? `${session.unitName} · ${session.operatorId}`
        : 'Municipal Unit 04',
      comments: 'Full priority queue and road inspection corridor audit generated from SAFE EYE.',
      hazards,
      inspections,
    });
  };

  const handleDownloadInspectionPdf = (inspection: InspectionRecord) => {
    const linked = hazards.filter((h) => h.inspectionId === inspection.id);
    generateHazardPdfReport({
      title: `Corridor Inspection Report — ${inspection.roadName}`,
      referenceNumber: inspection.id,
      reporterContact: `${session?.unitName || 'Municipal Unit 04'} · ${inspection.operatorId}`,
      comments: inspection.summary,
      hazards: linked.length > 0 ? linked : hazards.slice(0, 2),
      inspections: [inspection],
    });
  };

  if (!session) {
    return <LoginGate onSignIn={handleSignIn} />;
  }

  const workspaceContent = (
    <WorkspaceShell
      activeView={activeView}
      onNavigate={(view) => setActiveView(view)}
      session={session}
      onSwitchRole={handleSwitchRole}
      onSignOut={handleSignOut}
      pendingCount={pendingCount}
      dispatchedReportsCount={dispatchedReportsCount}
      quotaExceeded={quotaExceeded}
      onExportFullPdf={handleExportFullPdf}
    >
      {isLoading ? (
        <div className="space-y-4">
          <div className="h-10 w-72 rounded-lg bg-zinc-900 animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-28 rounded-xl bg-[#111114] border border-zinc-800/80 animate-pulse" />
            ))}
          </div>
          <div className="h-80 rounded-xl bg-[#111114] border border-zinc-800/80 animate-pulse" />
        </div>
      ) : loadError ? (
        <div className="p-6 rounded-xl bg-[#111114] border border-red-800/60 text-sm text-red-300 flex items-center justify-between">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => void fetchState()}
            className="h-8 px-3 rounded bg-zinc-800 text-xs text-white cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : (
        <>
          {activeView === 'dashboard' && (
            <DashboardView
              session={session}
              hazards={hazards}
              inspections={inspections}
              reports={reports}
              onNavigate={(view) => setActiveView(view)}
              onSelectHazardInInbox={(hazard) => {
                setSelectedInboxId(hazard.id);
                setActiveView('inbox');
              }}
              onSelectHazardOnMap={(hazard) => {
                setSelectedMapId(hazard.id);
              }}
              onSelectReportForReview={(report) => {
                setSelectedOfficialReportId(report.id);
                setActiveView('reports');
              }}
              onDownloadPriorityPdf={handleExportFullPdf}
            />
          )}

          {activeView === 'capture' && (
            <CaptureView
              session={session}
              existingHazards={hazards}
              onSavedToInbox={fetchState}
              onNavigateToInbox={() => setActiveView('inbox')}
            />
          )}

          {activeView === 'map' && (
            <HazardMapView
              portalRole={session.portalRole}
              hazards={hazards}
              initialSelectedId={selectedMapId}
              onOpenInInbox={(hazard) => {
                setSelectedInboxId(hazard.id);
                setActiveView('inbox');
              }}
              onUpdateStatus={handleUpdateStatus}
            />
          )}

          {activeView === 'inbox' && (
            <InboxHistoryView
              portalRole={session.portalRole}
              hazards={hazards}
              inspections={inspections}
              initialSelectedHazardId={selectedInboxId}
              onUpdateHazard={handleUpdateHazard}
              onDeleteHazard={handleDeleteHazard}
              onSelectForSubmission={(hazardId) => {
                setPreselectedReportHazardId(hazardId);
                setActiveView('reports');
              }}
              onLocateOnMap={(hazard) => {
                setSelectedMapId(hazard.id);
                setActiveView('map');
              }}
              onDownloadInspectionPdf={handleDownloadInspectionPdf}
            />
          )}

          {activeView === 'reports' &&
            (session.portalRole === 'official' ? (
              <OfficialReportsConsole
                session={session}
                hazards={hazards}
                reports={reports}
                initialSelectedReportId={selectedOfficialReportId}
                onReportUpdated={fetchState}
                onLocateOnMap={(hazard) => {
                  setSelectedMapId(hazard.id);
                  setActiveView('map');
                }}
                onOpenInInbox={(hazard) => {
                  setSelectedInboxId(hazard.id);
                  setActiveView('inbox');
                }}
              />
            ) : (
              <ReportsView
                session={session}
                hazards={hazards}
                reports={reports}
                preselectedHazardId={preselectedReportHazardId}
                onReportSubmitted={fetchState}
              />
            ))}
        </>
      )}
    </WorkspaceShell>
  );

  if (!MAPS_API_KEY) {
    return (
      <div className="min-h-screen bg-[#09090b] text-zinc-100">
        <div className="bg-amber-950/90 border-b border-amber-700/60 text-amber-200 px-4 py-2 text-xs text-center">
          Google Maps API key (`VITE_GOOGLE_MAPS_API_KEY`) is not configured yet. Map views require a valid key.
        </div>
        {workspaceContent}
      </div>
    );
  }

  return (
    <APIProvider apiKey={MAPS_API_KEY} libraries={['marker']}>
      {workspaceContent}
    </APIProvider>
  );
}
