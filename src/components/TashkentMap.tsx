"use client";

import { useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, useMap } from "react-leaflet";
import L from "leaflet";
import { Incident } from "@/types/incident";
import { TASHKENT_CENTER } from "@/data/districts";

interface TashkentMapProps {
  incidents: Incident[];
  selectedId: string | null;
  onSelect: (incident: Incident) => void;
}

function getMarkerColor(incident: Incident): string {
  if (incident.status === "Hal qilingan") return "#10B981";
  if (incident.riskScore >= 80) return "#EF4444";
  return "#F59E0B";
}

function createRiskIcon(incident: Incident, isSelected: boolean): L.DivIcon {
  const color = getMarkerColor(incident);
  const isCritical = incident.status !== "Hal qilingan" && incident.riskScore >= 80;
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
        duration: 0.7,
      });
    }
  }, [incident, map]);

  return null;
}

export default function TashkentMap({
  incidents,
  selectedId,
  onSelect,
}: TashkentMapProps) {
  const [mapKey, setMapKey] = useState<string | null>(null);

  useEffect(() => {
    setMapKey(`tashkent-map-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    return () => {
      setMapKey(null);
    };
  }, []);

  const selectedIncident =
    incidents.find((item) => item.id === selectedId) || null;

  if (!mapKey) {
    return <div className="h-full w-full bg-[#0B0F19]" />;
  }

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
      {incidents.map((incident) => (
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
