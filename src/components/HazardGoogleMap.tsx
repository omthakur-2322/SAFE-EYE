import React, { useEffect, useMemo, useState } from 'react';
import {
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import { Maximize2, LocateFixed } from 'lucide-react';
import type { HazardRecord, SeverityLevel } from '../types.ts';
import { SeverityIndicator, StatusIndicator } from './HazardBadge.tsx';
import { ResilientImage } from './ResilientImage.tsx';

interface HazardGoogleMapProps {
  hazards: HazardRecord[];
  selectedHazardId?: string | null;
  onSelectHazard?: (hazard: HazardRecord) => void;
  pickerCoord?: { lat: number; lng: number } | null;
  onPickCoordinate?: (lat: number, lng: number) => void;
  heightClassName?: string;
  showInfoWindow?: boolean;
  onOpenInInbox?: (hazard: HazardRecord) => void;
}

const DEFAULT_CENTER = { lat: 47.6085, lng: -122.3325 };

function getSeverityPinColors(severity: SeverityLevel, isRepaired: boolean) {
  if (isRepaired) {
    return { background: '#3f3f46', borderColor: '#71717a', glyphColor: '#e4e4e7' };
  }
  if (severity === 'High') {
    return { background: '#dc2626', borderColor: '#fca5a5', glyphColor: '#ffffff' };
  }
  if (severity === 'Medium') {
    return { background: '#d97706', borderColor: '#fcd34d', glyphColor: '#ffffff' };
  }
  return { background: '#059669', borderColor: '#6ee7b7', glyphColor: '#ffffff' };
}

interface HazardMarkerProps {
  hazard: HazardRecord;
  isSelected: boolean;
  showInfoWindow: boolean;
  onSelect: (hazard: HazardRecord) => void;
  onCloseInfo: () => void;
  onOpenInInbox?: (hazard: HazardRecord) => void;
}

const HazardMarkerItem: React.FC<HazardMarkerProps> = ({
  hazard,
  isSelected,
  showInfoWindow,
  onSelect,
  onCloseInfo,
  onOpenInInbox,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const colors = getSeverityPinColors(hazard.severity, hazard.status === 'Repaired');

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: hazard.lat, lng: hazard.lng }}
        onClick={() => onSelect(hazard)}
        title={`${hazard.id}: ${hazard.type} (${hazard.severity})`}
        zIndex={isSelected ? 50 : hazard.severity === 'High' ? 30 : 10}
      >
        <Pin
          background={colors.background}
          borderColor={isSelected ? '#3b82f6' : colors.borderColor}
          glyphColor={colors.glyphColor}
          scale={isSelected ? 1.25 : 1.0}
        />
      </AdvancedMarker>

      {showInfoWindow && isSelected && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={290}
          onCloseClick={onCloseInfo}
        >
          <div className="bg-[#111114] text-zinc-100 p-2 rounded-md min-w-[235px]">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="font-mono text-[11px] text-zinc-400">{hazard.id}</span>
              <SeverityIndicator severity={hazard.severity} />
            </div>
            <ResilientImage
              src={hazard.imageUrl}
              alt={`${hazard.type} at ${hazard.roadName}`}
              className="w-full h-24 object-cover rounded border border-zinc-800 mb-2"
            />
            <div className="text-xs font-semibold text-white">{hazard.type}</div>
            <div className="text-[11px] text-zinc-400 mt-0.5">{hazard.roadName}</div>
            <div className="flex items-center justify-between text-[11px] text-zinc-400 mt-2 pt-2 border-t border-zinc-800">
              <StatusIndicator status={hazard.status} />
              <span className="font-mono tabular-nums text-zinc-300">
                {hazard.confidence}% conf
              </span>
            </div>
            {onOpenInInbox && (
              <button
                type="button"
                onClick={() => onOpenInInbox(hazard)}
                className="mt-2 w-full h-7 rounded bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-medium transition-colors cursor-pointer"
              >
                Inspect Hazard Record
              </button>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
};

const MapCameraControls: React.FC<{
  hazards: HazardRecord[];
  selectedHazard?: HazardRecord | null;
  pickerCoord?: { lat: number; lng: number } | null;
}> = ({ hazards, selectedHazard, pickerCoord }) => {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    if (selectedHazard) {
      map.panTo({ lat: selectedHazard.lat, lng: selectedHazard.lng });
    } else if (pickerCoord) {
      map.panTo(pickerCoord);
    }
  }, [map, selectedHazard?.id, selectedHazard?.lat, selectedHazard?.lng, pickerCoord?.lat, pickerCoord?.lng]);

  const handleFitAllPins = () => {
    if (!map || hazards.length === 0) return;
    if (hazards.length === 1) {
      map.panTo({ lat: hazards[0].lat, lng: hazards[0].lng });
      map.setZoom(15);
      return;
    }
    let north = -90;
    let south = 90;
    let east = -180;
    let west = 180;
    hazards.forEach((h) => {
      if (h.lat > north) north = h.lat;
      if (h.lat < south) south = h.lat;
      if (h.lng > east) east = h.lng;
      if (h.lng < west) west = h.lng;
    });
    map.fitBounds({ north, south, east, west }, 48);
  };

  const handleMyLocation = () => {
    if (!map || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        map.panTo({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        map.setZoom(15);
      },
      () => {
        // Ignore blocked location silently
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  return (
    <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5">
      {hazards.length > 0 && (
        <button
          type="button"
          onClick={handleFitAllPins}
          className="h-8 px-2.5 rounded-md bg-[#111114]/90 hover:bg-zinc-800 border border-zinc-700/80 text-[11px] font-medium text-zinc-100 flex items-center gap-1.5 cursor-pointer backdrop-blur-sm"
          title="Fit all hazard pins in view"
        >
          <Maximize2 className="w-3 h-3 text-zinc-300" />
          <span>Fit All Pins</span>
        </button>
      )}
      <button
        type="button"
        onClick={handleMyLocation}
        className="h-8 px-2.5 rounded-md bg-[#111114]/90 hover:bg-zinc-800 border border-zinc-700/80 text-[11px] font-medium text-zinc-100 flex items-center gap-1.5 cursor-pointer backdrop-blur-sm"
        title="Center map on your current GPS location"
      >
        <LocateFixed className="w-3 h-3 text-blue-400" />
        <span>My GPS</span>
      </button>
    </div>
  );
};

export const HazardGoogleMap: React.FC<HazardGoogleMapProps> = ({
  hazards,
  selectedHazardId,
  onSelectHazard,
  pickerCoord,
  onPickCoordinate,
  heightClassName = 'h-[480px]',
  showInfoWindow = true,
  onOpenInInbox,
}) => {
  const [infoOpenId, setInfoOpenId] = useState<string | null>(selectedHazardId ?? null);

  useEffect(() => {
    if (selectedHazardId !== undefined) {
      setInfoOpenId(selectedHazardId);
    }
  }, [selectedHazardId]);

  const selectedHazard = useMemo(
    () => hazards.find((h) => h.id === (selectedHazardId ?? infoOpenId)) ?? null,
    [hazards, selectedHazardId, infoOpenId]
  );

  const initialCenter = useMemo(() => {
    if (pickerCoord) return pickerCoord;
    if (selectedHazard) return { lat: selectedHazard.lat, lng: selectedHazard.lng };
    if (hazards.length > 0) return { lat: hazards[0].lat, lng: hazards[0].lng };
    return DEFAULT_CENTER;
  }, []);

  return (
    <div className={`relative w-full ${heightClassName} rounded-lg overflow-hidden border border-zinc-800 bg-[#0d0d10]`}>
      <GoogleMap
        mapId="DEMO_MAP_ID"
        colorScheme="DARK"
        defaultCenter={initialCenter}
        defaultZoom={13}
        gestureHandling="greedy"
        disableDefaultUI={false}
        streetViewControl={false}
        mapTypeControl={false}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        onClick={(ev) => {
          if (onPickCoordinate && ev.detail.latLng) {
            onPickCoordinate(
              Number(ev.detail.latLng.lat.toFixed(5)),
              Number(ev.detail.latLng.lng.toFixed(5))
            );
          }
        }}
      >
        <MapCameraControls
          hazards={hazards}
          selectedHazard={selectedHazard}
          pickerCoord={pickerCoord}
        />

        {hazards.map((hazard) => (
          <HazardMarkerItem
            key={hazard.id}
            hazard={hazard}
            isSelected={(selectedHazardId ?? infoOpenId) === hazard.id}
            showInfoWindow={showInfoWindow}
            onSelect={(h) => {
              setInfoOpenId(h.id);
              onSelectHazard?.(h);
            }}
            onCloseInfo={() => setInfoOpenId(null)}
            onOpenInInbox={onOpenInInbox}
          />
        ))}

        {pickerCoord && (
          <AdvancedMarker position={pickerCoord} title="Selected Inspection GPS Location" zIndex={90}>
            <Pin background="#2563eb" borderColor="#93c5fd" glyphColor="#ffffff" scale={1.2} />
          </AdvancedMarker>
        )}
      </GoogleMap>
    </div>
  );
};
