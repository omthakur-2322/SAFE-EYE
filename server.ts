import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'safe-eye-db.json');

interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface HazardRecord {
  id: string;
  inboxIndex: number;
  type: 'Pothole' | 'Cracked Surface' | 'Damaged Road Edge' | 'Standing Water' | 'Debris / Obstacle';
  roadName: string;
  lat: number;
  lng: number;
  severity: 'Low' | 'Medium' | 'High';
  confidence: number;
  status: 'Pending' | 'Needs Review' | 'Submitted' | 'Repaired';
  capturedAt: string;
  inspectorNotes: string;
  recommendedAction: string;
  imageUrl: string;
  boundingBox: BoundingBox;
  priorityScore: number;
  inspectionId?: string;
  operatorId: string;
}

interface InspectionRecord {
  id: string;
  roadName: string;
  operatorId: string;
  inspectedAt: string;
  sourceType: 'Video Footage' | 'Live Camera' | 'Road Frame';
  durationSec: number;
  framesAnalyzed: number;
  hazardsDetected: number;
  highestSeverity: 'Low' | 'Medium' | 'High';
  lat: number;
  lng: number;
  distanceKm: number;
  summary: string;
  thumbnailUrl: string;
}

interface OfficialReportSubmission {
  id: string;
  referenceNumber: string;
  department: string;
  reporterContact: string;
  comments: string;
  hazardIds: string[];
  submittedAt: string;
  status: 'Dispatched' | 'Acknowledged' | 'In Progress' | 'Resolved';
  officialResponse?: string;
  assignedCrew?: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

interface DatabaseState {
  hazards: HazardRecord[];
  inspections: InspectionRecord[];
  reports: OfficialReportSubmission[];
}

function computePriorityScore(severity: 'Low' | 'Medium' | 'High', confidence: number, status: string): number {
  if (status === 'Repaired') return 10;
  const severityWeight = severity === 'High' ? 70 : severity === 'Medium' ? 45 : 22;
  const confidenceBonus = Math.round((confidence / 100) * 25);
  const pendingBonus = status === 'Pending' || status === 'Needs Review' ? 5 : 0;
  return Math.min(100, severityWeight + confidenceBonus + pendingBonus);
}

function getInitialSeedState(): DatabaseState {
  const hazards: HazardRecord[] = [
    {
      id: 'SE-2026-0041',
      inboxIndex: 1,
      type: 'Pothole',
      roadName: 'Oakridge Ave & 4th St (Northbound)',
      lat: 47.6062,
      lng: -122.3321,
      severity: 'High',
      confidence: 96,
      status: 'Pending',
      capturedAt: '2026-12-16T09:42:00.000Z',
      inspectorNotes: 'Deep circular asphalt depression in northbound bike lane, ~45 cm wide and 8 cm deep with edge spalling.',
      recommendedAction: 'Immediate cold-patch fill and perimeter milling within 24 hours.',
      imageUrl: '/src/assets/images/pothole_dashcam_1797496596568.jpg',
      boundingBox: { x: 40, y: 61, width: 23, height: 18 },
      priorityScore: 98,
      inspectionId: 'INSP-2026-101',
      operatorId: 'unit-04-inspector',
    },
    {
      id: 'SE-2026-0042',
      inboxIndex: 2,
      type: 'Cracked Surface',
      roadName: '742 Maplewood Blvd',
      lat: 47.6114,
      lng: -122.3264,
      severity: 'Medium',
      confidence: 89,
      status: 'Needs Review',
      capturedAt: '2026-12-15T15:18:00.000Z',
      inspectorNotes: 'Extensive alligator cracking spanning 3.2 m across right travel lane indicating sub-base fatigue.',
      recommendedAction: 'Schedule infrared asphalt resurfacing and crack sealing.',
      imageUrl: '/src/assets/images/cracked_road_dashcam_1797496596196.jpg',
      boundingBox: { x: 25, y: 54, width: 52, height: 28 },
      priorityScore: 72,
      inspectionId: 'INSP-2026-102',
      operatorId: 'unit-04-inspector',
    },
    {
      id: 'SE-2026-0043',
      inboxIndex: 3,
      type: 'Damaged Road Edge',
      roadName: 'Riverview Rd near Milepost 8',
      lat: 47.5985,
      lng: -122.3412,
      severity: 'High',
      confidence: 92,
      status: 'Submitted',
      capturedAt: '2026-12-14T11:05:00.000Z',
      inspectorNotes: 'Severe shoulder erosion and asphalt slab breakup dropping toward riverbank embankment.',
      recommendedAction: 'Install warning delineators and stabilize embankment shoulder.',
      imageUrl: '/src/assets/images/damaged_edge_dashcam_1797496596378.jpg',
      boundingBox: { x: 40, y: 51, width: 41, height: 34 },
      priorityScore: 93,
      inspectionId: 'INSP-2026-103',
      operatorId: 'unit-04-inspector',
    },
    {
      id: 'SE-2026-0044',
      inboxIndex: 4,
      type: 'Standing Water',
      roadName: 'Harbor Pkwy & Pine St',
      lat: 47.6095,
      lng: -122.3395,
      severity: 'Medium',
      confidence: 87,
      status: 'Pending',
      capturedAt: '2026-12-13T16:30:00.000Z',
      inspectorNotes: 'Storm drain obstructed with leaf/gravel debris causing curb lane ponding >6 cm deep.',
      recommendedAction: 'Dispatch vactor truck to clear storm inlet grate and flush lateral.',
      imageUrl: '/src/assets/images/standing_water_dashcam_1797496596219.jpg',
      boundingBox: { x: 54, y: 63, width: 29, height: 22 },
      priorityScore: 71,
      inspectionId: 'INSP-2026-104',
      operatorId: 'unit-04-inspector',
    },
    {
      id: 'SE-2026-0045',
      inboxIndex: 5,
      type: 'Pothole',
      roadName: 'Cedar Crest Pkwy & 12th Ave',
      lat: 47.6152,
      lng: -122.3189,
      severity: 'High',
      confidence: 94,
      status: 'Pending',
      capturedAt: '2026-12-12T10:15:00.000Z',
      inspectorNotes: 'Sharp-edged utility trench settlement creating deep tire impact risk along bus corridor.',
      recommendedAction: 'Emergency steel plate placement followed by full-depth asphalt patch.',
      imageUrl: '/src/assets/images/pothole_dashcam_1797496596568.jpg',
      boundingBox: { x: 42, y: 62, width: 21, height: 16 },
      priorityScore: 95,
      inspectionId: 'INSP-2026-105',
      operatorId: 'unit-04-inspector',
    },
    {
      id: 'SE-2026-0046',
      inboxIndex: 6,
      type: 'Cracked Surface',
      roadName: 'Westlake Industrial Way',
      lat: 47.6198,
      lng: -122.3372,
      severity: 'Low',
      confidence: 84,
      status: 'Repaired',
      capturedAt: '2026-12-10T14:22:00.000Z',
      inspectorNotes: 'Linear thermal reflection crack along freight turn lane; sealed during routine crew sweep.',
      recommendedAction: 'Monitor joint seal integrity during Q1 inspection.',
      imageUrl: '/src/assets/images/cracked_road_dashcam_1797496596196.jpg',
      boundingBox: { x: 32, y: 58, width: 38, height: 22 },
      priorityScore: 10,
      inspectionId: 'INSP-2026-106',
      operatorId: 'unit-04-inspector',
    },
  ];

  const inspections: InspectionRecord[] = [
    {
      id: 'INSP-2026-101',
      roadName: 'Oakridge Ave & 4th St Corridor',
      operatorId: 'unit-04-inspector',
      inspectedAt: '2026-12-16T09:42:00.000Z',
      sourceType: 'Video Footage',
      durationSec: 184,
      framesAnalyzed: 46,
      hazardsDetected: 1,
      highestSeverity: 'High',
      lat: 47.6062,
      lng: -122.3321,
      distanceKm: 2.4,
      summary: 'Northbound arterial scan identified 1 high-severity bike lane pothole requiring rapid dispatch.',
      thumbnailUrl: '/src/assets/images/pothole_dashcam_1797496596568.jpg',
    },
    {
      id: 'INSP-2026-102',
      roadName: 'Maplewood Blvd (Blocks 600–900)',
      operatorId: 'unit-04-inspector',
      inspectedAt: '2026-12-15T15:18:00.000Z',
      sourceType: 'Video Footage',
      durationSec: 240,
      framesAnalyzed: 60,
      hazardsDetected: 1,
      highestSeverity: 'Medium',
      lat: 47.6114,
      lng: -122.3264,
      distanceKm: 3.1,
      summary: 'Surface fatigue and alligator cracking documented across right lane near 742 Maplewood Blvd.',
      thumbnailUrl: '/src/assets/images/cracked_road_dashcam_1797496596196.jpg',
    },
    {
      id: 'INSP-2026-103',
      roadName: 'Riverview Rd (Mileposts 7–9)',
      operatorId: 'unit-04-inspector',
      inspectedAt: '2026-12-14T11:05:00.000Z',
      sourceType: 'Live Camera',
      durationSec: 310,
      framesAnalyzed: 78,
      hazardsDetected: 1,
      highestSeverity: 'High',
      lat: 47.5985,
      lng: -122.3412,
      distanceKm: 4.6,
      summary: 'Shoulder erosion along riverside bend flagged and dispatched to municipal civil crew.',
      thumbnailUrl: '/src/assets/images/damaged_edge_dashcam_1797496596378.jpg',
    },
    {
      id: 'INSP-2026-104',
      roadName: 'Harbor Pkwy & Pine St Intersection',
      operatorId: 'unit-04-inspector',
      inspectedAt: '2026-12-13T16:30:00.000Z',
      sourceType: 'Road Frame',
      durationSec: 95,
      framesAnalyzed: 24,
      hazardsDetected: 1,
      highestSeverity: 'Medium',
      lat: 47.6095,
      lng: -122.3395,
      distanceKm: 1.5,
      summary: 'Standing stormwater ponding detected over blocked storm grate after afternoon rainfall.',
      thumbnailUrl: '/src/assets/images/standing_water_dashcam_1797496596219.jpg',
    },
    {
      id: 'INSP-2026-105',
      roadName: 'Cedar Crest Pkwy Transit Loop',
      operatorId: 'unit-04-inspector',
      inspectedAt: '2026-12-12T10:15:00.000Z',
      sourceType: 'Video Footage',
      durationSec: 215,
      framesAnalyzed: 54,
      hazardsDetected: 1,
      highestSeverity: 'High',
      lat: 47.6152,
      lng: -122.3189,
      distanceKm: 2.9,
      summary: 'Bus corridor utility settlement detected near 12th Ave stop.',
      thumbnailUrl: '/src/assets/images/pothole_dashcam_1797496596568.jpg',
    },
    {
      id: 'INSP-2026-106',
      roadName: 'Westlake Industrial Way',
      operatorId: 'unit-04-inspector',
      inspectedAt: '2026-12-10T14:22:00.000Z',
      sourceType: 'Video Footage',
      durationSec: 160,
      framesAnalyzed: 40,
      hazardsDetected: 1,
      highestSeverity: 'Low',
      lat: 47.6198,
      lng: -122.3372,
      distanceKm: 2.2,
      summary: 'Routine freight corridor pass completed; minor thermal cracking sealed and verified.',
      thumbnailUrl: '/src/assets/images/cracked_road_dashcam_1797496596196.jpg',
    },
  ];

  const reports: OfficialReportSubmission[] = [
    {
      id: 'REP-001',
      referenceNumber: 'SE-AUTH-2026-019',
      department: 'City Public Works — Street Maintenance Division',
      reporterContact: 'Municipal Unit 04 · ops.unit04@citytransport.gov',
      comments: 'Riverbank shoulder erosion near Milepost 8 requires barrier placement prior to weekend storm forecast.',
      hazardIds: ['SE-2026-0043'],
      submittedAt: '2026-12-14T12:15:00.000Z',
      status: 'Acknowledged',
    },
  ];

  return { hazards, inspections, reports };
}

function readDb(): DatabaseState {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const initial = getInitialSeedState();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    return JSON.parse(raw) as DatabaseState;
  } catch {
    const initial = getInitialSeedState();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
}

function writeDb(state: DatabaseState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), 'utf-8');
}

function resolveImageInput(imageInput: string): { mimeType: string; base64Data: string } {
  if (imageInput.startsWith('data:')) {
    const match = imageInput.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) {
      throw new Error('Invalid base64 image data URL format.');
    }
    return { mimeType: match[1], base64Data: match[2] };
  }

  // Allow referencing local bundled assets safely within src/assets/images
  if (imageInput.startsWith('/src/assets/images/')) {
    const safeFileName = path.basename(imageInput);
    const localPath = path.join(__dirname, 'src', 'assets', 'images', safeFileName);
    if (!fs.existsSync(localPath)) {
      throw new Error(`Sample road image not found: ${safeFileName}`);
    }
    const buffer = fs.readFileSync(localPath);
    const ext = path.extname(safeFileName).toLowerCase();
    const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    return { mimeType, base64Data: buffer.toString('base64') };
  }

  throw new Error('Unsupported image source format.');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/state', (_req, res) => {
    const db = readDb();
    res.json(db);
  });

  app.post('/api/analyze-road', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
        return;
      }

      const { imageDataUrl, roadName } = req.body as {
        imageDataUrl?: string;
        roadName?: string;
      };

      if (!imageDataUrl || typeof imageDataUrl !== 'string') {
        res.status(400).json({ error: 'imageDataUrl is required for road damage analysis.' });
        return;
      }

      const { mimeType, base64Data } = resolveImageInput(imageDataUrl);

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const responseSchema = {
        type: 'text' as const,
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            roadConditionSummary: { type: 'string' },
            hazards: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  type: {
                    type: 'string',
                    enum: [
                      'Pothole',
                      'Cracked Surface',
                      'Damaged Road Edge',
                      'Standing Water',
                      'Debris / Obstacle',
                    ],
                  },
                  severity: {
                    type: 'string',
                    enum: ['Low', 'Medium', 'High'],
                  },
                  confidence: { type: 'number' },
                  description: { type: 'string' },
                  recommendedAction: { type: 'string' },
                  boundingBox: {
                    type: 'object',
                    properties: {
                      x: { type: 'number', description: 'Left edge percentage 0-100 (integer between 0 and 95)' },
                      y: { type: 'number', description: 'Top edge percentage 0-100 (integer between 0 and 95)' },
                      width: { type: 'number', description: 'Box width percentage 0-100 (integer between 5 and 100)' },
                      height: { type: 'number', description: 'Box height percentage 0-100 (integer between 5 and 100)' },
                    },
                    required: ['x', 'y', 'width', 'height'],
                  },
                },
                required: [
                  'type',
                  'severity',
                  'confidence',
                  'description',
                  'recommendedAction',
                  'boundingBox',
                ],
              },
            },
          },
          required: ['roadConditionSummary', 'hazards'],
        },
      };

      const attempts: Array<{ model: 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite'; thinking: 'low' | 'minimal' }> = [
        { model: 'gemini-3.5-flash-lite', thinking: 'minimal' },
        { model: 'gemini-4-hydrogen', thinking: 'low' },
        { model: 'gemini-3.5-flash-lite', thinking: 'minimal' },
      ];

      let rawText: string | undefined;
      let lastError: unknown;

      for (let i = 0; i < attempts.length; i++) {
        const { model, thinking } = attempts[i];
        const startedAt = Date.now();
        try {
          const interaction = await ai.interactions.create({
            model,
            input: [
              {
                type: 'text',
                text: `Perform an exhaustive road safety inspection of this image${roadName ? ` captured along "${roadName}"` : ''}. Scan the entire visible roadway (foreground, mid-ground, bike lanes, travel lanes, shoulders, curbs, and storm drains) and return ALL distinct road hazards present in the frame. Classify each hazard as "Pothole", "Cracked Surface", "Damaged Road Edge", "Standing Water", or "Debris / Obstacle". For every hazard provide severity ("Low", "Medium", "High"), confidence score (0 to 100), concise field description, recommended repair action, and tight boundingBox coordinates using 0-100 percentage units (NOT 0-1000). Example: a centered lower-road pothole is roughly x:38, y:60, width:24, height:18.`,
              },
              {
                type: 'image',
                data: base64Data,
                mime_type: mimeType,
              },
            ],
            system_instruction:
              'You are SAFE EYE, a municipal civil-engineering computer vision analyzer for road hazard detection. Detect every real road surface hazard visible in the image without omitting secondary hazards, return accurate percentage bounding boxes in 0-100 scale (not 0-1000), and provide concise engineering notes.',
            generation_config: {
              thinking_level: thinking,
            },
            response_format: responseSchema,
            store: false,
          });

          if (interaction.output_text) {
            console.log(`[analyze-road] succeeded with ${model} in ${Date.now() - startedAt}ms`);
            rawText = interaction.output_text;
            break;
          }
        } catch (err: unknown) {
          lastError = err;
          console.warn(`[analyze-road] attempt ${i + 1} (${model}) failed in ${Date.now() - startedAt}ms:`, err instanceof Error ? err.message : err);
          if (i < attempts.length - 1) {
            await new Promise((resolve) => setTimeout(resolve, 400 * (i + 1)));
          }
        }
      }

      if (!rawText) {
        if (lastError instanceof Error) {
          throw lastError;
        }
        res.status(502).json({ error: 'AI vision analyzer returned an empty response.' });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        roadConditionSummary: string;
        hazards: Array<{
          type: HazardRecord['type'];
          severity: HazardRecord['severity'];
          confidence: number;
          description: string;
          recommendedAction: string;
          boundingBox: BoundingBox;
        }>;
      };

      const normalizedHazards = (parsed.hazards || []).map((h) => {
        const rawConf = typeof h.confidence === 'number' ? h.confidence : 85;
        const confidence = rawConf <= 1 ? Math.round(rawConf * 100) : Math.round(Math.max(1, Math.min(99, rawConf)));

        let rx = Number(h.boundingBox?.x ?? 30);
        let ry = Number(h.boundingBox?.y ?? 45);
        let rw = Number(h.boundingBox?.width ?? 25);
        let rh = Number(h.boundingBox?.height ?? 20);

        // If model returned 0-1000 normalized coordinates, convert cleanly to 0-100 percentages
        if (rx > 100 || ry > 100 || rw > 100 || rh > 100) {
          rx /= 10;
          ry /= 10;
          rw /= 10;
          rh /= 10;
        } else if (rx <= 1 && ry <= 1 && rw <= 1 && rh <= 1 && (rw > 0 || rh > 0)) {
          // If model returned 0-1 fractional coordinates
          rx *= 100;
          ry *= 100;
          rw *= 100;
          rh *= 100;
        }

        const x = Math.round(Math.max(0, Math.min(92, rx)));
        const y = Math.round(Math.max(0, Math.min(92, ry)));
        const width = Math.round(Math.max(6, Math.min(100 - x, rw)));
        const height = Math.round(Math.max(6, Math.min(100 - y, rh)));

        return {
          ...h,
          confidence,
          boundingBox: { x, y, width, height },
        };
      });

      res.json({
        roadConditionSummary: parsed.roadConditionSummary || 'Road surface scan completed.',
        hazards: normalizedHazards,
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Road hazard AI analysis failed.';
      console.error('[analyze-road] error:', error);
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/hazards', (req, res) => {
    const db = readDb();
    const { hazards: incomingHazards, inspection } = req.body as {
      hazards?: Array<Partial<HazardRecord>>;
      inspection?: Partial<InspectionRecord>;
    };

    if (!Array.isArray(incomingHazards) || incomingHazards.length === 0) {
      res.status(400).json({ error: 'At least one hazard record is required.' });
      return;
    }

    const inspectionId = inspection?.id || `INSP-2026-${String(db.inspections.length + 101).padStart(3, '0')}`;
    let nextInboxIndex = db.hazards.reduce((max, h) => Math.max(max, h.inboxIndex), 0);
    let nextSerial = db.hazards.length + 41;

    const createdHazards: HazardRecord[] = incomingHazards.map((item) => {
      nextInboxIndex += 1;
      nextSerial += 1;
      const severity: HazardRecord['severity'] =
        item.severity === 'High' || item.severity === 'Medium' || item.severity === 'Low' ? item.severity : 'Medium';
      const confidence = typeof item.confidence === 'number' ? Math.max(1, Math.min(99, Math.round(item.confidence))) : 88;
      const status: HazardRecord['status'] =
        item.status === 'Pending' || item.status === 'Needs Review' || item.status === 'Submitted' || item.status === 'Repaired'
          ? item.status
          : 'Pending';

      return {
        id: item.id || `SE-2026-${String(nextSerial).padStart(4, '0')}`,
        inboxIndex: nextInboxIndex,
        type: item.type || 'Pothole',
        roadName: item.roadName || 'Unassigned Corridor',
        lat: typeof item.lat === 'number' ? item.lat : 47.6062,
        lng: typeof item.lng === 'number' ? item.lng : -122.3321,
        severity,
        confidence,
        status,
        capturedAt: item.capturedAt || new Date().toISOString(),
        inspectorNotes: item.inspectorNotes || 'Detected via SAFE EYE inspection workflow.',
        recommendedAction: item.recommendedAction || 'Dispatch field crew for surface inspection.',
        imageUrl: item.imageUrl || '/src/assets/images/pothole_dashcam_1797496596568.jpg',
        boundingBox: item.boundingBox || { x: 35, y: 55, width: 25, height: 20 },
        priorityScore: computePriorityScore(severity, confidence, status),
        inspectionId,
        operatorId: item.operatorId || 'unit-04-inspector',
      };
    });

    db.hazards = [...createdHazards, ...db.hazards];

    if (inspection) {
      const highestSeverity: InspectionRecord['highestSeverity'] = createdHazards.some((h) => h.severity === 'High')
        ? 'High'
        : createdHazards.some((h) => h.severity === 'Medium')
          ? 'Medium'
          : 'Low';

      const newInspection: InspectionRecord = {
        id: inspectionId,
        roadName: inspection.roadName || createdHazards[0].roadName,
        operatorId: inspection.operatorId || createdHazards[0].operatorId,
        inspectedAt: inspection.inspectedAt || new Date().toISOString(),
        sourceType: inspection.sourceType || 'Road Frame',
        durationSec: typeof inspection.durationSec === 'number' ? inspection.durationSec : 45,
        framesAnalyzed: typeof inspection.framesAnalyzed === 'number' ? inspection.framesAnalyzed : 1,
        hazardsDetected: createdHazards.length,
        highestSeverity,
        lat: createdHazards[0].lat,
        lng: createdHazards[0].lng,
        distanceKm: typeof inspection.distanceKm === 'number' ? inspection.distanceKm : 1.2,
        summary: inspection.summary || `Logged ${createdHazards.length} hazard(s) along ${createdHazards[0].roadName}.`,
        thumbnailUrl: createdHazards[0].imageUrl,
      };
      db.inspections = [newInspection, ...db.inspections];
    }

    writeDb(db);
    res.status(201).json({ createdHazards, state: db });
  });

  app.patch('/api/hazards/:id', (req, res) => {
    const db = readDb();
    const { id } = req.params;
    const index = db.hazards.findIndex((h) => h.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'Hazard record not found.' });
      return;
    }

    const patch = req.body as Partial<HazardRecord>;
    const current = db.hazards[index];
    const updated: HazardRecord = {
      ...current,
      ...patch,
      id: current.id,
      inboxIndex: current.inboxIndex,
    };
    updated.priorityScore = computePriorityScore(updated.severity, updated.confidence, updated.status);

    db.hazards[index] = updated;
    writeDb(db);
    res.json({ hazard: updated, state: db });
  });

  app.delete('/api/hazards/:id', (req, res) => {
    const db = readDb();
    const { id } = req.params;
    const nextHazards = db.hazards.filter((h) => h.id !== id);
    if (nextHazards.length === db.hazards.length) {
      res.status(404).json({ error: 'Hazard record not found.' });
      return;
    }
    db.hazards = nextHazards;
    writeDb(db);
    res.json({ ok: true, state: db });
  });

  app.post('/api/reports', (req, res) => {
    const db = readDb();
    const { department, reporterContact, comments, hazardIds } = req.body as {
      department?: string;
      reporterContact?: string;
      comments?: string;
      hazardIds?: string[];
    };

    if (!department || !reporterContact || !Array.isArray(hazardIds) || hazardIds.length === 0) {
      res.status(400).json({ error: 'Department, reporter contact, and at least one hazard are required.' });
      return;
    }

    const submission: OfficialReportSubmission = {
      id: `REP-${String(db.reports.length + 1).padStart(3, '0')}`,
      referenceNumber: `SE-AUTH-2026-${String(db.reports.length + 20).padStart(3, '0')}`,
      department,
      reporterContact,
      comments: comments || '',
      hazardIds,
      submittedAt: new Date().toISOString(),
      status: 'Dispatched',
    };

    db.hazards = db.hazards.map((h) => {
      if (!hazardIds.includes(h.id)) return h;
      const nextStatus: HazardRecord['status'] = h.status === 'Repaired' ? 'Repaired' : 'Submitted';
      return {
        ...h,
        status: nextStatus,
        priorityScore: computePriorityScore(h.severity, h.confidence, nextStatus),
      };
    });

    db.reports = [submission, ...db.reports];
    writeDb(db);
    res.status(201).json({ submission, state: db });
  });

  app.patch('/api/reports/:id', (req, res) => {
    const db = readDb();
    const { id } = req.params;
    const index = db.reports.findIndex((r) => r.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'Official report not found.' });
      return;
    }

    const { status, officialResponse, assignedCrew, reviewedBy, markHazardsRepaired } = req.body as {
      status?: OfficialReportSubmission['status'];
      officialResponse?: string;
      assignedCrew?: string;
      reviewedBy?: string;
      markHazardsRepaired?: boolean;
    };

    const current = db.reports[index];
    const validStatus: OfficialReportSubmission['status'] =
      status === 'Dispatched' || status === 'Acknowledged' || status === 'In Progress' || status === 'Resolved'
        ? status
        : current.status;

    const updated: OfficialReportSubmission = {
      ...current,
      status: validStatus,
      officialResponse: typeof officialResponse === 'string' ? officialResponse : current.officialResponse,
      assignedCrew: typeof assignedCrew === 'string' ? assignedCrew : current.assignedCrew,
      reviewedBy: typeof reviewedBy === 'string' ? reviewedBy : current.reviewedBy,
      reviewedAt: new Date().toISOString(),
    };

    db.reports[index] = updated;

    if (markHazardsRepaired || validStatus === 'Resolved') {
      db.hazards = db.hazards.map((h) => {
        if (!updated.hazardIds.includes(h.id)) return h;
        return {
          ...h,
          status: 'Repaired',
          priorityScore: computePriorityScore(h.severity, h.confidence, 'Repaired'),
        };
      });
    }

    writeDb(db);
    res.json({ submission: updated, state: db });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SAFE EYE server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SAFE EYE server:', err);
  process.exit(1);
});
