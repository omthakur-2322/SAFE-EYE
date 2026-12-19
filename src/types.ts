export type HazardType =
  | 'Pothole'
  | 'Cracked Surface'
  | 'Damaged Road Edge'
  | 'Standing Water'
  | 'Debris / Obstacle';

export type SeverityLevel = 'Low' | 'Medium' | 'High';

export type HazardStatus = 'Pending' | 'Needs Review' | 'Submitted' | 'Repaired';

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface HazardRecord {
  id: string;
  inboxIndex: number;
  type: HazardType;
  roadName: string;
  lat: number;
  lng: number;
  severity: SeverityLevel;
  confidence: number;
  status: HazardStatus;
  capturedAt: string;
  inspectorNotes: string;
  recommendedAction: string;
  imageUrl: string;
  boundingBox: BoundingBox;
  priorityScore: number;
  inspectionId?: string;
  operatorId: string;
}

export interface InspectionRecord {
  id: string;
  roadName: string;
  operatorId: string;
  inspectedAt: string;
  sourceType: 'Video Footage' | 'Live Camera' | 'Road Frame';
  durationSec: number;
  framesAnalyzed: number;
  hazardsDetected: number;
  highestSeverity: SeverityLevel;
  lat: number;
  lng: number;
  distanceKm: number;
  summary: string;
  thumbnailUrl: string;
}

export type ReportStatus = 'Dispatched' | 'Acknowledged' | 'In Progress' | 'Resolved';

export interface OfficialReportSubmission {
  id: string;
  referenceNumber: string;
  department: string;
  reporterContact: string;
  comments: string;
  hazardIds: string[];
  submittedAt: string;
  status: ReportStatus;
  officialResponse?: string;
  assignedCrew?: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface DetectedCandidate {
  tempId: string;
  type: HazardType;
  severity: SeverityLevel;
  confidence: number;
  description: string;
  recommendedAction: string;
  boundingBox: BoundingBox;
  frameUrl?: string;
  confirmed: boolean;
  dismissed: boolean;
}

export type AppView = 'dashboard' | 'capture' | 'map' | 'inbox' | 'reports';

export type PortalRole = 'citizen' | 'official';

export interface OperatorSession {
  portalRole: PortalRole;
  operatorId: string;
  unitName: string;
  role: string;
  department?: string;
  signedInAt: string;
}
