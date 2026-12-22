"use client";

import { useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";

interface MiniLocationPickerProps {
  lat: number;
  lng: number;
  onChange: (lat: number, lng: number) => void;
}

const pinIcon = L.divIcon({
  className: "picker-marker",
  html: `
    <div style="position:relative;width:22px;height:22px;display:flex;align-items:center;justify-content:center;">
      <span class="marker-pulse-ring" style="position:absolute;inset:-4px;border-radius:9999px;background:#3B82F6;opacity:0.55;"></span>
      <span style="
        position:relative;
        display:block;
        width:18px;
        height:18px;
        border-radius:9999px;
        background:#3B82F6;
        border:3px solid #FFFFFF;
        box-shadow:0 0 14px #3B82F6CC;
      "></span>
    </div>
  `,
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

function ClickHandler({ onChange }: { onChange: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onChange(
        Number(e.latlng.lat.toFixed(5)),
        Number(e.latlng.lng.toFixed(5))
      );
    },
  });
  return null;
}

function RecenterMap({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], map.getZoom(), { animate: true });
  }, [lat, lng, map]);
  return null;
}

export default function MiniLocationPicker({
  lat,
  lng,
  onChange,
}: MiniLocationPickerProps) {
  const [mapKey, setMapKey] = useState<string | null>(null);

  useEffect(() => {
    setMapKey(`mini-picker-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    return () => {
      setMapKey(null);
    };
  }, []);

  if (!mapKey) {
    return <div className="h-full w-full bg-[#0B0F19]" />;
  }

  return (
    <MapContainer
      key={mapKey}
      center={[lat, lng]}
      zoom={12}
      scrollWheelZoom={true}
      className="h-full w-full z-0"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      <RecenterMap lat={lat} lng={lng} />
      <ClickHandler onChange={onChange} />
      <Marker position={[lat, lng]} icon={pinIcon} />
    </MapContainer>
  );
}
