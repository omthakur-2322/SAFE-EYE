import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  ArrowRight,
  Camera,
  Landmark,
  User,
  MapPin,
  FileText,
  CheckCircle2,
} from 'lucide-react';
import type { OperatorSession, PortalRole } from '../types.ts';

interface LoginGateProps {
  onSignIn: (session: OperatorSession) => void;
}

const DEPARTMENTS = [
  'City Public Works — Street Maintenance Division',
  'Department of Transportation — Roadway & Drainage Engineering',
  'Municipal Traffic Safety & Active Mobility Office',
  'Regional Highway & Arterial Repair Authority',
];

export const LoginGate: React.FC<LoginGateProps> = ({ onSignIn }) => {
  const [portalRole, setPortalRole] = useState<PortalRole>('citizen');
  const [operatorId, setOperatorId] = useState('citizen-reporter-01');
  const [displayName, setDisplayName] = useState('Alex Rivera (Citizen)');
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [password, setPassword] = useState('••••••••••••');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const handleRoleChange = (role: PortalRole) => {
    setPortalRole(role);
    setError('');
    if (role === 'citizen') {
      setOperatorId('citizen-reporter-01');
      setDisplayName('Alex Rivera (Citizen)');
    } else {
      setOperatorId('gov-pwd-official');
      setDisplayName('Municipal Inspector · Unit 04');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedId = operatorId.trim();
    const cleanedName = displayName.trim();
    if (!cleanedId) {
      setError(
        portalRole === 'citizen'
          ? 'Enter a Citizen Username or Reporter ID to continue.'
          : 'Enter your Government Official ID to continue.'
      );
      return;
    }
    setError('');
    onSignIn({
      portalRole,
      operatorId: cleanedId,
      unitName:
        cleanedName ||
        (portalRole === 'citizen' ? `Citizen (${cleanedId})` : `Official (${cleanedId})`),
      role: portalRole === 'citizen' ? 'Public Road Reporter' : 'Municipal Road Authority Official',
      department: portalRole === 'official' ? department : undefined,
      signedInAt: new Date().toISOString(),
    });
  };

  const isOfficial = portalRole === 'official';

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col justify-between px-4 py-8">
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between text-xs text-zinc-500">
        <span className="font-mono tracking-wider uppercase text-zinc-300">SAFE EYE</span>
        <span className="font-mono">Dual-Portal Road Safety Platform</span>
      </div>

      <div className="w-full max-w-5xl mx-auto my-8 grid grid-cols-1 lg:grid-cols-12 border border-zinc-800/90 bg-[#111114] rounded-xl overflow-hidden">
        {/* Left Portal Distinction Column */}
        <div className="lg:col-span-6 p-8 lg:p-10 border-b lg:border-b-0 lg:border-r border-zinc-800/80 flex flex-col justify-between bg-[#0e0e11]">
          <div>
            <div
              className={`w-11 h-11 rounded-lg border flex items-center justify-center mb-6 transition-colors ${
                isOfficial
                  ? 'bg-amber-950/40 border-amber-600/50 text-amber-400'
                  : 'bg-blue-950/40 border-blue-600/50 text-blue-400'
              }`}
            >
              {isOfficial ? <Landmark className="w-5 h-5" /> : <Camera className="w-5 h-5" />}
            </div>

            <p
              className={`text-xs font-medium tracking-wider uppercase mb-2 ${
                isOfficial ? 'text-amber-400' : 'text-blue-400'
              }`}
            >
              {isOfficial ? 'Government Authority Console' : 'Citizen Public Reporting Portal'}
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-white mb-2">SAFE EYE</h1>
            <p className="text-sm font-medium text-zinc-300 mb-4">
              {isOfficial
                ? 'Municipal Hazard Review, Triage & Crew Dispatch'
                : 'Live Camera Road Capture & Civic Hazard Reporting'}
            </p>
            <p className="text-sm text-zinc-400 leading-relaxed">
              {isOfficial
                ? 'Dedicated portal for city road engineers and public works officials to inspect incoming citizen reports, review AI evidence and GPS pins, assign repair crews, and export official work orders.'
                : 'Easy-to-use public interface where everyday drivers and citizens capture potholes, road cracks, or standing water directly from their camera and submit geotagged reports to government officials.'}
            </p>
          </div>

          <div className="mt-8 pt-6 border-t border-zinc-800/80 space-y-3 text-xs text-zinc-300">
            <div className="text-[11px] uppercase tracking-wider text-zinc-500 font-medium">
              {isOfficial ? 'Government Official Capabilities' : 'Normal User Capabilities'}
            </div>
            {isOfficial ? (
              <>
                <div className="flex items-center gap-2.5">
                  <FileText className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>View, acknowledge &amp; resolve all submitted citizen reports</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Inspect citywide hazard pins &amp; assign maintenance priority</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Update repair statuses &amp; download municipal PDF work orders</span>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2.5">
                  <Camera className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  <span>Auto-detect road hazards live from your camera or uploaded video</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <MapPin className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  <span>Automatically tag GPS location &amp; check nearby road hazards</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <FileText className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  <span>Submit verified hazard reports directly to road officials</span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Right Portal Switcher + Sign-In Form */}
        <div className="lg:col-span-6 p-8 lg:p-10 flex flex-col justify-center">
          <div className="mb-5">
            <h2 className="text-xl font-semibold text-white tracking-tight">Choose Your Interface</h2>
            <p className="text-sm text-zinc-400 mt-1">
              Select whether you are reporting road damage or reviewing reports as a government official.
            </p>
          </div>

          {/* Distinct Two-Interface Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
            <button
              type="button"
              onClick={() => handleRoleChange('citizen')}
              className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                portalRole === 'citizen'
                  ? 'bg-blue-950/35 border-blue-500/80 text-white'
                  : 'bg-[#09090b] border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <User
                  className={`w-4 h-4 ${
                    portalRole === 'citizen' ? 'text-blue-400' : 'text-zinc-500'
                  }`}
                />
                <span className="text-[11px] font-mono text-blue-400">
                  {portalRole === 'citizen' ? 'Selected' : 'Public'}
                </span>
              </div>
              <div className="text-sm font-semibold">Normal User</div>
              <div className="text-xs text-zinc-400 mt-0.5">Capture &amp; report road hazards</div>
            </button>

            <button
              type="button"
              onClick={() => handleRoleChange('official')}
              className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                portalRole === 'official'
                  ? 'bg-amber-950/35 border-amber-500/80 text-white'
                  : 'bg-[#09090b] border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <Landmark
                  className={`w-4 h-4 ${
                    portalRole === 'official' ? 'text-amber-400' : 'text-zinc-500'
                  }`}
                />
                <span className="text-[11px] font-mono text-amber-400">
                  {portalRole === 'official' ? 'Selected' : 'Authority'}
                </span>
              </div>
              <div className="text-sm font-semibold">Government Official</div>
              <div className="text-xs text-zinc-400 mt-0.5">Review reports &amp; dispatch repairs</div>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="operator-id" className="block text-xs font-medium text-zinc-300 mb-1.5">
                  {isOfficial ? 'Official Badge / ID' : 'Reporter ID'}
                </label>
                <input
                  id="operator-id"
                  type="text"
                  value={operatorId}
                  onChange={(e) => setOperatorId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#09090b] border border-zinc-800 text-xs font-mono text-zinc-100 focus:outline-none focus:border-blue-500 transition-colors"
                />
              </div>

              <div>
                <label htmlFor="display-name" className="block text-xs font-medium text-zinc-300 mb-1.5">
                  {isOfficial ? 'Official / Unit Name' : 'Your Name'}
                </label>
                <input
                  id="display-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#09090b] border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-blue-500 transition-colors"
                />
              </div>
            </div>

            {isOfficial && (
              <div>
                <label htmlFor="gov-dept" className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Government Authority / Division
                </label>
                <select
                  id="gov-dept"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#09090b] border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="operator-password" className="block text-xs font-medium text-zinc-300">
                  Passcode
                </label>
                <span className="text-xs text-zinc-500">
                  {isOfficial ? 'Municipal Authority Access' : 'Quick Citizen Access'}
                </span>
              </div>
              <div className="relative">
                <input
                  id="operator-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-10 pl-3 pr-10 rounded-lg bg-[#09090b] border border-zinc-800 text-sm text-zinc-100 focus:outline-none focus:border-blue-500 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 p-1 cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && <p className="text-xs text-red-400">{error}</p>}

            <button
              type="submit"
              className={`w-full h-10 rounded-lg text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                isOfficial
                  ? 'bg-amber-600 hover:bg-amber-500 text-zinc-950 font-semibold'
                  : 'bg-blue-600 hover:bg-blue-500 text-white'
              }`}
            >
              <span>
                {isOfficial ? 'Enter Government Official Console' : 'Enter Citizen Reporting Portal'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>

      <div className="max-w-5xl w-full mx-auto text-center text-xs text-zinc-600">
        SAFE EYE Road Safety Platform · Separate Citizen &amp; Municipal Authority Workspaces
      </div>
    </div>
  );
};
