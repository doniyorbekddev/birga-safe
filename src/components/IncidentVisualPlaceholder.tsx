"use client";

import { AlertTriangle, Lightbulb, Construction, ShieldCheck } from "lucide-react";
import { Incident } from "@/types/incident";

interface Props {
  incident: Incident;
  className?: string;
}

export function IncidentVisualPlaceholder({ incident, className = "h-44" }: Props) {
  if (incident.imageUrl) {
    return (
      <div className={`relative w-full overflow-hidden rounded-xl border border-[#1F2937] bg-[#0B0F19] ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={incident.imageUrl}
          alt={incident.title}
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B0F19]/90 via-[#0B0F19]/30 to-transparent px-3 py-2 flex items-center justify-between text-[11px] font-mono text-gray-300">
          <span>AI VISION VERIFIED</span>
          <span>CONF: {incident.aiConfidence}%</span>
        </div>
      </div>
    );
  }

  const isResolved = incident.status === "Hal qilingan";
  const accentColor = isResolved
    ? "#10B981"
    : incident.riskScore >= 80
    ? "#EF4444"
    : "#F59E0B";

  const Icon = isResolved
    ? ShieldCheck
    : incident.category === "Yoritish"
    ? Lightbulb
    : incident.category === "Ochiq quduq"
    ? AlertTriangle
    : Construction;

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl border border-[#1F2937] bg-[#0B0F19] flex flex-col items-center justify-center ${className}`}
    >
      {/* Subtle tactical grid background */}
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            "linear-gradient(to right, #1F2937 1px, transparent 1px), linear-gradient(to bottom, #1F2937 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />
      {/* Corner brackets */}
      <div className="absolute top-2.5 left-2.5 h-3.5 w-3.5 border-t-2 border-l-2 border-gray-600" />
      <div className="absolute top-2.5 right-2.5 h-3.5 w-3.5 border-t-2 border-r-2 border-gray-600" />
      <div className="absolute bottom-2.5 left-2.5 h-3.5 w-3.5 border-b-2 border-l-2 border-gray-600" />
      <div className="absolute bottom-2.5 right-2.5 h-3.5 w-3.5 border-b-2 border-r-2 border-gray-600" />

      <div className="relative z-10 flex flex-col items-center gap-2 px-4 text-center">
        <div
          className="flex h-12 w-12 items-center justify-center rounded-xl border"
          style={{
            backgroundColor: `${accentColor}1A`,
            borderColor: `${accentColor}55`,
            color: accentColor,
          }}
        >
          <Icon className="h-6 w-6" />
        </div>
        <div className="text-xs font-medium text-gray-300">
          {incident.subType}
        </div>
        <div className="font-mono text-[10px] text-gray-500">
          {incident.lat.toFixed(4)}°N, {incident.lng.toFixed(4)}°E • CAM-AI
        </div>
      </div>

      {/* Top HUD badge */}
      <div className="absolute top-2.5 left-8 right-8 flex items-center justify-between font-mono text-[10px] text-gray-400">
        <span>{incident.id}</span>
        <span style={{ color: accentColor }}>AI {incident.aiConfidence}%</span>
      </div>
    </div>
  );
}
