"use client";

import { Fragment, useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, Circle, useMap } from "react-leaflet";
import L from "leaflet";
import { Incident } from "@/types/incident";
import { TASHKENT_CENTER } from "@/data/districts";

export type MapDisplayMode = "both" | "markers" | "heatmap";

interface TashkentMapProps {
  incidents: Incident[];
  selectedId: string | null;
  onSelect: (incident: Incident) => void;
  mapMode?: MapDisplayMode;
}

function getMarkerColor(incident: Incident): string {
  if (incident.status === "Hal qilingan") return "#10B981";
  if (incident.riskScore >= 80) return "#EF4444";
  return "#F59E0B";
}

function createRiskIcon(incident: Incident, isSelected: boolean): L.DivIcon {
  const color = getMarkerColor(incident);
  const isCritical =
    incident.status !== "Hal qilingan" && incident.riskScore >= 80;
  const size = isSelected ? 22 : 16;

  return L.divIcon({
    className: "custom-risk-marker",
    html: `
      <div style="position:relative;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;">
        ${
          isCritical
            ? `<span class="marker-pulse-ring" style="position:absolute;inset:-4px;border-radius:9999px;background:${color};opacity:0.55;"></span>`
            : ""
        }
        <span style="
          position:relative;
          display:block;
          width:${size}px;
          height:${size}px;
          border-radius:9999px;
          background:${color};
          border:2.5px solid ${isSelected ? "#FFFFFF" : "#0B0F19"};
          box-shadow:0 0 ${isSelected ? "18px" : "10px"} ${color}AA;
          transition:all 0.2s ease;
        "></span>
      </div>
    `,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function FlyToSelected({ incident }: { incident: Incident | null }) {
  const map = useMap();

  useEffect(() => {
    if (incident) {
      map.flyTo([incident.lat, incident.lng], Math.max(map.getZoom(), 13), {
        duration: 0.65,
      });
    }
  }, [incident, map]);

  return null;
}

export default function TashkentMap({
  incidents,
  selectedId,
  onSelect,
  mapMode = "both",
}: TashkentMapProps) {
  const [mapKey, setMapKey] = useState<string | null>(null);

  useEffect(() => {
    setMapKey(
      `tashkent-map-${Date.now()}-${Math.random().toString(36).slice(2)}`
    );
    return () => {
      setMapKey(null);
    };
  }, []);

  const selectedIncident =
    incidents.find((item) => item.id === selectedId) || null;

  if (!mapKey) {
    return <div className="h-full w-full bg-[#0B0F19]" />;
  }

  const showHeatmap = mapMode === "heatmap" || mapMode === "both";
  const showMarkers = mapMode === "markers" || mapMode === "both";

  const activeIncidents = incidents.filter((i) => i.status !== "Hal qilingan");

  return (
    <MapContainer
      key={mapKey}
      center={TASHKENT_CENTER}
      zoom={12}
      scrollWheelZoom={true}
      className="h-full w-full z-0"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      <FlyToSelected incident={selectedIncident} />

      {/* Predictive Risk Heatmap Layers */}
      {showHeatmap &&
        activeIncidents.map((incident) => {
          const isHigh = incident.riskScore >= 80;
          const baseColor = isHigh ? "#EF4444" : "#F59E0B";
          const outerRadius = isHigh
            ? 520 + (incident.riskScore - 80) * 16
            : 360 + incident.riskScore * 2;
          const innerRadius = Math.round(outerRadius * 0.45);
          return (
            <Fragment key={`heat-${incident.id}`}>
              <Circle
                center={[incident.lat, incident.lng]}
                radius={outerRadius}
                pathOptions={{
                  color: "transparent",
                  fillColor: baseColor,
                  fillOpacity: mapMode === "heatmap" ? 0.22 : 0.12,
                }}
              />
              <Circle
                center={[incident.lat, incident.lng]}
                radius={innerRadius}
                pathOptions={{
                  color: "transparent",
                  fillColor: baseColor,
                  fillOpacity: mapMode === "heatmap" ? 0.36 : 0.2,
                }}
              />
            </Fragment>
          );
        })}

      {/* Incident Markers */}
      {showMarkers &&
        incidents.map((incident) => (
          <Marker
            key={incident.id}
            position={[incident.lat, incident.lng]}
            icon={createRiskIcon(incident, incident.id === selectedId)}
            eventHandlers={{
              click: () => onSelect(incident),
            }}
          />
        ))}
    </MapContainer>
  );
}
