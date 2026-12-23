"use client";

import { useState, useRef, useCallback, DragEvent, ChangeEvent } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  UploadCloud,
  Sparkles,
  MapPin,
  CheckCircle2,
  Building2,
  AlertTriangle,
  Trash2,
  ArrowRight,
  Cpu,
  ShieldCheck,
  Code2,
  Mail,
  LocateFixed,
  ClipboardList,
  Zap,
} from "lucide-react";
import { useIncidents } from "@/context/IncidentContext";
import { useAuth } from "@/context/AuthContext";
import { getSavedGmailSubscribers } from "@/lib/emailSubscribers";
import { TASHKENT_DISTRICTS, findNearestDistrict } from "@/data/districts";
import { AIAnalysisResult, IncidentCategory } from "@/types/incident";

const MiniLocationPicker = dynamic(
  () => import("@/components/MiniLocationPicker"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#0B0F19] text-xs text-gray-500">
        Mini-xarita yuklanmoqda...
      </div>
    ),
  }
);

function inferCategoryFromType(muammoTuri: string): IncidentCategory {
  const lower = muammoTuri.toLowerCase();
  if (
    lower.includes("quduq") ||
    lower.includes("qudug") ||
    lower.includes("lyuk") ||
    lower.includes("drenaj")
  ) {
    return "Ochiq quduq";
  }
  if (
    lower.includes("yorit") ||
    lower.includes("chiroq") ||
    lower.includes("qorong")
  ) {
    return "Yoritish";
  }
  return "Yo'l xavfsizligi";
}

function compressImageFile(
  file: File,
  maxWidth = 1024,
  quality = 0.75
): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Rasmni o'qib bo'lmadi."));
    reader.onload = () => {
      const originalDataUrl = reader.result;
      if (typeof originalDataUrl !== "string") {
        reject(new Error("Noto'g'ri rasm formati."));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error("Rasmni qayta ishlab bo'lmadi."));
      img.onload = () => {
        let targetWidth = img.width;
        let targetHeight = img.height;

        if (targetWidth > maxWidth) {
          targetHeight = Math.round((targetHeight * maxWidth) / targetWidth);
          targetWidth = maxWidth;
        }

        const canvas = document.createElement("canvas");
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve({
            dataUrl: originalDataUrl,
            mimeType: file.type || "image/jpeg",
          });
          return;
        }

        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        const compressedDataUrl = canvas.toDataURL("image/jpeg", quality);
        resolve({ dataUrl: compressedDataUrl, mimeType: "image/jpeg" });
      };
      img.src = originalDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

const PRESETS = [
  {
    label: "Ochiq quduq",
    text: "Ko'cha chetida qopqog'isiz ochiq quduq bor, piyodalar uchun xavfli",
  },
  {
    label: "Ishlamayotgan svetofor",
    text: "Asosiy chorrahada svetofor butunlay o'chib qolgan, tirbandlik yuzaga kelmoqda",
  },
  {
    label: "Qorong'i ko'cha",
    text: "Kechki vaqtda ko'cha chiroqlari yonmayapti, piyodalar yo'lagi butunlay qorong'i",
  },
  {
    label: "Yo'ldagi chuqur",
    text: "Asfalt qatnov qismida chuqur o'yiq bor, mashinalar keskin tormoz bermoqda",
  },
];

export default function ReportPage() {
  const { addIncident } = useIncidents();
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<string>("image/jpeg");
  const [fileName, setFileName] = useState<string>("");
  const [isDragging, setIsDragging] = useState(false);

  const [selectedDistrict, setSelectedDistrict] = useState(
    TASHKENT_DISTRICTS[0].name
  );
  const [selectedMahalla, setSelectedMahalla] = useState(
    TASHKENT_DISTRICTS[0].mahallas[0]
  );
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: TASHKENT_DISTRICTS[0].lat,
    lng: TASHKENT_DISTRICTS[0].lng,
  });
  const [gpsStatus, setGpsStatus] = useState<
    "idle" | "detecting" | "detected" | "fallback"
  >("idle");
  const [comment, setComment] = useState("");
  const [notifyEmail, setNotifyEmail] = useState("");

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<AIAnalysisResult | null>(null);
  const [showJson, setShowJson] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [emailStatus, setEmailStatus] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const currentDistrictObj =
    TASHKENT_DISTRICTS.find((d) => d.name === selectedDistrict) ||
    TASHKENT_DISTRICTS[0];

  const canAnalyze = Boolean(imagePreview || comment.trim().length > 0);

  const detectGpsLocation = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsStatus("fallback");
      return;
    }
    setGpsStatus("detecting");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        const isNearTashkent =
          lat >= 41.05 && lat <= 41.55 && lng >= 68.9 && lng <= 69.65;
        if (isNearTashkent) {
          setCoords({ lat, lng });
          const nearest = findNearestDistrict(lat, lng);
          setSelectedDistrict(nearest.name);
          setSelectedMahalla(nearest.mahallas[0] || nearest.name);
        }
        setGpsStatus("detected");
      },
      () => {
        setGpsStatus("fallback");
      },
      { enableHighAccuracy: true, timeout: 4000 }
    );
  }, []);

  const runAnalysis = useCallback(
    async (override?: {
      imageBase64?: string | null;
      mimeType?: string;
      fileName?: string;
      district?: string;
      comment?: string;
    }) => {
      const img =
        override?.imageBase64 !== undefined ? override.imageBase64 : imagePreview;
      const cmt = override?.comment !== undefined ? override.comment : comment;
      if (!img && !cmt.trim()) {
        setErrorMsg("Tahlil qilish uchun rasm yuklang yoki qisqa izoh kiriting.");
        return;
      }
      setErrorMsg(null);
      setIsAnalyzing(true);
      setAnalysis(null);

      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageBase64: img,
            mimeType: override?.mimeType || imageMime,
            comment: cmt,
            district: override?.district || selectedDistrict,
            fileName: override?.fileName || fileName,
          }),
        });

        if (!res.ok) {
          let serverDetail = `HTTP ${res.status}`;
          try {
            const errJson = (await res.json()) as {
              error?: string;
              details?: string;
            };
            serverDetail = errJson.error || errJson.details || serverDetail;
          } catch {
            const errText = await res.text().catch(() => "");
            if (errText) serverDetail = `${serverDetail}: ${errText.slice(0, 140)}`;
          }
          throw new Error(`Tahlil serverida xatolik (${serverDetail})`);
        }

        const data = (await res.json()) as AIAnalysisResult;
        setAnalysis(data);
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "AI tahlilida kutilmagan xatolik yuz berdi."
        );
      } finally {
        setIsAnalyzing(false);
      }
    },
    [imagePreview, comment, imageMime, selectedDistrict, fileName]
  );

  const handleFile = async (file: File) => {
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.type) && !file.type.startsWith("image/")) {
      setErrorMsg("Iltimos, faqat rasm faylini (JPG, PNG, WEBP) yuklang.");
      return;
    }
    setErrorMsg(null);
    setFileName(file.name);
    setAnalysis(null);
    setSubmittedId(null);

    try {
      const { dataUrl, mimeType } = await compressImageFile(file, 1024, 0.75);
      setImagePreview(dataUrl);
      setImageMime(mimeType);
      void runAnalysis({
        imageBase64: dataUrl,
        mimeType,
        fileName: file.name,
        district: selectedDistrict,
        comment,
      });
    } catch (err) {
      console.error("Image compression error:", err);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Rasmni siqishda xatolik yuz berdi."
      );
    }
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const handleDistrictChange = (districtName: string) => {
    setSelectedDistrict(districtName);
    const found = TASHKENT_DISTRICTS.find((d) => d.name === districtName);
    if (found) {
      setCoords({ lat: found.lat, lng: found.lng });
      setSelectedMahalla(found.mahallas[0] || found.name);
    }
  };

  const handleMapClick = (lat: number, lng: number) => {
    setCoords({ lat, lng });
    const nearest = findNearestDistrict(lat, lng);
    setSelectedDistrict(nearest.name);
    setSelectedMahalla(nearest.mahallas[0] || nearest.name);
  };

  const handleQuickPreset = (text: string) => {
    setComment(text);
    setErrorMsg(null);
  };

  const handleConfirmAndPublish = () => {
    if (!analysis) return;

    const mahalla =
      selectedMahalla || currentDistrictObj.mahallas[0] || selectedDistrict;
    const category =
      analysis.kategoriya || inferCategoryFromType(analysis.muammo_turi);

    const created = addIncident({
      title: `${analysis.muammo_turi} — ${selectedDistrict}`,
      category,
      subType: analysis.muammo_turi,
      riskScore: analysis.xavf_darajasi,
      riskLevel: analysis.daraja_matni,
      agency: analysis.tegishli_organ,
      district: selectedDistrict,
      mahalla,
      address: comment.trim()
        ? comment.trim()
        : `${selectedDistrict} tumani, ${mahalla} mahallasi (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`,
      lat: coords.lat,
      lng: coords.lng,
      status: "Yangi",
      description: analysis.qisqa_tavsif,
      imageUrl: imagePreview,
      aiConfidence: analysis.source === "gemini" ? 96 : 94,
      reporter: user
        ? `${user.name} (${user.role})`
        : "Fuqaro (3 soniyali AI-xabar)",
      reporterEmail: notifyEmail.trim() || user?.email || undefined,
    });

    setSubmittedId(created.id);
    setEmailStatus("Gmail xabarnoma tekshirilmoqda...");

    const recipients = [
      ...getSavedGmailSubscribers(),
      ...(notifyEmail.trim()
        ? [notifyEmail.trim()]
        : user?.email
        ? [user.email]
        : []),
    ];

    fetch("/api/notify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: created.id,
        title: created.title,
        category: created.category,
        riskScore: created.riskScore,
        riskLevel: created.riskLevel,
        agency: created.agency,
        district: created.district,
        mahalla: created.mahalla,
        address: created.address,
        description: created.description,
        lat: created.lat,
        lng: created.lng,
        status: created.status,
        recipients,
      }),
    })
      .then((r) => r.json())
      .then((data: { sent?: boolean; message?: string }) => {
        setEmailStatus(
          data.message ||
            (data.sent
              ? "Gmail orqali xabarnoma yuborildi."
              : "Gmail xabarnoma yuborilmadi.")
        );
      })
      .catch(() => {
        setEmailStatus("Gmail xabarnoma yuborishda tarmoq xatosi.");
      });
  };

  const handleReset = () => {
    setImagePreview(null);
    setFileName("");
    setComment("");
    setNotifyEmail("");
    setAnalysis(null);
    setSubmittedId(null);
    setEmailStatus(null);
    setErrorMsg(null);
  };

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#3B82F6]/30 bg-[#3B82F6]/10 px-3 py-1 text-xs font-medium text-[#3B82F6] mb-2">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Gemini Vision AI • Tezkor tasniflash</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            3 soniyali AI-xabar
          </h1>
          <p className="text-sm text-gray-400">
            Rasm yuklang yoki qisqa izoh yozing — sun&apos;iy intellekt xavf darajasi va mas&apos;ul organni avtomatik aniqlaydi.
          </p>
        </div>
      </div>

      {/* Success Banner */}
      {submittedId && (
        <div className="animate-slide-up-pop rounded-2xl border border-[#10B981]/40 bg-[#10B981]/10 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-6 w-6 text-[#10B981] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-white">
                Signal muvaffaqiyatli qabul qilindi! ({submittedId})
              </h2>
              <p className="text-sm text-gray-300 mt-0.5">
                Yangi insident Jonli Xavfsizlik Xaritasiga va kuzatuv tizimiga qo&apos;shildi.
              </p>
              {emailStatus && (
                <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg border border-[#3B82F6]/30 bg-[#3B82F6]/10 px-2.5 py-1 text-xs text-[#93C5FD]">
                  <Mail className="h-3.5 w-3.5 shrink-0" />
                  <span>{emailStatus}</span>
                </div>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href={`/my-reports?id=${encodeURIComponent(submittedId)}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] transition-colors"
            >
              <ClipboardList className="h-3.5 w-3.5" />
              <span>Statusni kuzatish</span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#0B0F19] hover:bg-[#059669] hover:text-white transition-colors"
            >
              <span>Xaritada ko&apos;rish</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={handleReset}
              className="rounded-xl border border-[#1F2937] bg-[#0B0F19] px-3 py-2 text-xs text-gray-400 hover:text-white transition-colors"
            >
              Yangi xabar
            </button>
          </div>
        </div>
      )}

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column */}
        <div className="lg:col-span-7 space-y-5">
          {/* 1. Photo Drag & Drop */}
          <div className="rounded-2xl border border-[#1F2937] bg-[#111827] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">
                1. Voqea joyidan foto yuklash
              </h2>
              {imagePreview && (
                <button
                  type="button"
                  onClick={() => {
                    setImagePreview(null);
                    setFileName("");
                    setAnalysis(null);
                  }}
                  className="inline-flex items-center gap-1 text-xs text-[#EF4444] hover:underline"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  O&apos;chirish
                </button>
              )}
            </div>

            {!imagePreview ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={onDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`cursor-pointer rounded-xl border-2 border-dashed p-7 text-center transition-all ${
                  isDragging
                    ? "border-[#3B82F6] bg-[#3B82F6]/10"
                    : "border-[#1F2937] bg-[#0B0F19] hover:border-[#3B82F6]/60 hover:bg-[#0B0F19]/80"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={onFileChange}
                  className="hidden"
                />
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#3B82F6]/15 text-[#3B82F6]">
                  <UploadCloud className="h-6 w-6" />
                </div>
                <p className="mt-3 text-sm font-medium text-white">
                  Rasmni shu yerga tashlang yoki tanlang
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  JPG, PNG, WEBP — ochiq quduq, svetofor, chuqur yoki qorong&apos;i ko&apos;cha
                </p>
              </div>
            ) : (
              <div className="relative overflow-hidden rounded-xl border border-[#1F2937] bg-[#0B0F19]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imagePreview}
                  alt="Yuklangan rasm"
                  className="max-h-72 w-full object-cover"
                />
                {isAnalyzing && (
                  <div className="absolute inset-0 bg-[#0B0F19]/60 backdrop-blur-[2px] flex flex-col items-center justify-center">
                    <div className="ai-scan-line absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-[#3B82F6] to-transparent shadow-[0_0_20px_#3B82F6]" />
                    <Cpu className="h-8 w-8 text-[#3B82F6] animate-pulse" />
                    <span className="mt-2 font-mono text-xs font-semibold text-[#3B82F6]">
                      AI VISION TAHLIL QILMOQDA...
                    </span>
                  </div>
                )}
                <div className="absolute bottom-2 left-2 rounded-md bg-[#0B0F19]/85 px-2.5 py-1 font-mono text-[11px] text-gray-300 border border-[#1F2937]">
                  {fileName || "image.jpg"}
                </div>
              </div>
            )}

            {/* Quick Scenario Chips */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] text-gray-400">
                <Zap className="h-3 w-3 text-[#F59E0B]" />
                <span>Tezkor namuna (fotosiz sinash uchun):</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => handleQuickPreset(p.text)}
                    className="rounded-lg border border-[#1F2937] bg-[#0B0F19] px-2.5 py-1 text-[11px] text-gray-300 hover:border-[#3B82F6]/50 hover:text-white transition-colors"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 2. Location & Mini-map */}
          <div className="rounded-2xl border border-[#1F2937] bg-[#111827] p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-white">
                  2. Tuman, mahalla va koordinatalar
                </h2>
                {gpsStatus === "detected" && (
                  <span className="rounded-md bg-[#10B981]/15 px-2 py-0.5 text-[10px] font-semibold text-[#10B981] border border-[#10B981]/30">
                    GPS aniqlandi
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={detectGpsLocation}
                  disabled={gpsStatus === "detecting"}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#3B82F6]/40 bg-[#3B82F6]/10 px-2.5 py-1 text-[11px] font-medium text-[#3B82F6] hover:bg-[#3B82F6]/20 disabled:opacity-60 transition-colors"
                >
                  <LocateFixed className="h-3 w-3" />
                  <span>
                    {gpsStatus === "detecting" ? "Aniqlanmoqda..." : "Avto-GPS"}
                  </span>
                </button>
                <span className="font-mono text-xs text-[#3B82F6]">
                  {coords.lat.toFixed(4)}°N, {coords.lng.toFixed(4)}°E
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-gray-400">
                  Toshkent tumani
                </label>
                <select
                  value={selectedDistrict}
                  onChange={(e) => handleDistrictChange(e.target.value)}
                  className="w-full rounded-xl border border-[#1F2937] bg-[#0B0F19] px-3 py-2.5 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                >
                  {TASHKENT_DISTRICTS.map((d) => (
                    <option key={d.name} value={d.name}>
                      {d.name} tumani
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-gray-400">
                  Mahalla
                </label>
                <select
                  value={selectedMahalla}
                  onChange={(e) => setSelectedMahalla(e.target.value)}
                  className="w-full rounded-xl border border-[#1F2937] bg-[#0B0F19] px-3 py-2.5 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                >
                  {currentDistrictObj.mahallas.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-gray-400">
                  Izoh / Manzil tafsiloti
                </label>
                <input
                  type="text"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Masalan: Maktab oldida ochiq quduq bor..."
                  className="w-full rounded-xl border border-[#1F2937] bg-[#0B0F19] px-3 py-2.5 text-sm text-white placeholder:text-gray-600 focus:border-[#3B82F6] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-gray-400">
                  <Mail className="h-3.5 w-3.5 text-[#3B82F6]" />
                  <span>Gmail xabarnoma (ixtiyoriy)</span>
                </label>
                <input
                  type="email"
                  value={notifyEmail}
                  onChange={(e) => setNotifyEmail(e.target.value)}
                  placeholder="fuqaro@gmail.com"
                  className="w-full rounded-xl border border-[#1F2937] bg-[#0B0F19] px-3 py-2.5 text-sm text-white placeholder:text-gray-600 focus:border-[#3B82F6] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-xs text-gray-400">
                <MapPin className="h-3.5 w-3.5 text-[#3B82F6]" />
                <span>Xaritaga bosib aniq nuqtani belgilashingiz mumkin:</span>
              </div>
              <div className="h-56 w-full overflow-hidden rounded-xl border border-[#1F2937]">
                <MiniLocationPicker
                  lat={coords.lat}
                  lng={coords.lng}
                  onChange={handleMapClick}
                />
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-2.5 text-xs text-[#EF4444]">
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              onClick={() => void runAnalysis()}
              disabled={isAnalyzing || !canAnalyze}
              className="btn-sheen w-full flex items-center justify-center gap-2 rounded-xl bg-[#3B82F6] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-[#3B82F6]/25 hover:bg-[#2563EB] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isAnalyzing ? (
                <>
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>AI orqali tahlil qilinmoqda...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>AI orqali tahlil qilish</span>
                </>
              )}
            </button>
            {!canAnalyze && (
              <p className="text-center text-[11px] text-gray-500">
                Tahlil tugmasini faollashtirish uchun foto yuklang yoki izoh kiriting
              </p>
            )}
          </div>
        </div>

        {/* Right Column: AI Analysis Result */}
        <div className="lg:col-span-5">
          <div className="sticky top-24 rounded-2xl border border-[#1F2937] bg-[#111827] p-5 space-y-5">
            <div className="flex items-center justify-between border-b border-[#1F2937] pb-3">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-[#3B82F6]" />
                <h2 className="text-sm font-semibold text-white">
                  AI Tahlil Natijasi
                </h2>
              </div>
              {analysis && (
                <button
                  type="button"
                  onClick={() => setShowJson((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#1F2937] bg-[#0B0F19] px-2.5 py-1 font-mono text-[11px] text-gray-400 hover:text-white transition-colors"
                >
                  <Code2 className="h-3.5 w-3.5" />
                  <span>{showJson ? "Karta" : "JSON"}</span>
                </button>
              )}
            </div>

            {!analysis && !isAnalyzing && (
              <div className="flex flex-col items-center justify-center py-14 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#1F2937] bg-[#0B0F19] text-gray-500">
                  <ShieldCheck className="h-7 w-7" />
                </div>
                <p className="mt-4 text-sm font-medium text-gray-300">
                  Tahlil natijasi shu yerda ko&apos;rinadi
                </p>
                <p className="mt-1 max-w-xs text-xs text-gray-500">
                  Chap tomondan rasm yuklang, namuna tanlang yoki izoh yozib tahlil tugmasini bosing.
                </p>
              </div>
            )}

            {isAnalyzing && (
              <div className="flex flex-col items-center justify-center py-14 text-center space-y-3">
                <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#3B82F6] border-t-transparent" />
                <div className="text-sm font-medium text-white">
                  Kompyuter ko&apos;rish modeli ishlamoqda...
                </div>
                <p className="text-xs text-gray-400">
                  Muammo turi, xavf indeksi (0–100) va mas&apos;ul tashkilot aniqlanmoqda
                </p>
              </div>
            )}

            {analysis && !isAnalyzing && (
              <div className="animate-fade-up space-y-4">
                {showJson ? (
                  <pre className="overflow-x-auto rounded-xl border border-[#1F2937] bg-[#0B0F19] p-4 font-mono text-xs text-[#10B981]">
                    {JSON.stringify(
                      {
                        muammo_turi: analysis.muammo_turi,
                        xavf_darajasi: analysis.xavf_darajasi,
                        daraja_matni: analysis.daraja_matni,
                        tegishli_organ: analysis.tegishli_organ,
                        qisqa_tavsif: analysis.qisqa_tavsif,
                      },
                      null,
                      2
                    )}
                  </pre>
                ) : (
                  <>
                    <div className="rounded-xl border border-[#1F2937] bg-[#0B0F19] p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-400">
                          AI Xavf indeksi
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                            analysis.xavf_darajasi >= 80
                              ? "bg-[#EF4444]/15 text-[#EF4444]"
                              : analysis.xavf_darajasi >= 50
                              ? "bg-[#F59E0B]/15 text-[#F59E0B]"
                              : "bg-[#10B981]/15 text-[#10B981]"
                          }`}
                        >
                          {analysis.daraja_matni} xavf
                        </span>
                      </div>
                      <div className="mt-2 flex items-baseline gap-2">
                        <span
                          className={`font-mono text-4xl font-bold ${
                            analysis.xavf_darajasi >= 80
                              ? "text-[#EF4444]"
                              : analysis.xavf_darajasi >= 50
                              ? "text-[#F59E0B]"
                              : "text-[#10B981]"
                          }`}
                        >
                          {analysis.xavf_darajasi}
                        </span>
                        <span className="font-mono text-sm text-gray-500">
                          / 100
                        </span>
                      </div>
                      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#1F2937]">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${analysis.xavf_darajasi}%`,
                            backgroundColor:
                              analysis.xavf_darajasi >= 80
                                ? "#EF4444"
                                : analysis.xavf_darajasi >= 50
                                ? "#F59E0B"
                                : "#10B981",
                          }}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-xl border border-[#1F2937] bg-[#0B0F19] p-3">
                        <div className="flex items-center gap-1.5 text-[11px] text-gray-500">
                          <AlertTriangle className="h-3.5 w-3.5 text-[#F59E0B]" />
                          <span>Muammo turi</span>
                        </div>
                        <div className="mt-1 text-sm font-semibold text-white">
                          {analysis.muammo_turi}
                        </div>
                      </div>

                      <div className="rounded-xl border border-[#1F2937] bg-[#0B0F19] p-3">
                        <div className="flex items-center gap-1.5 text-[11px] text-gray-500">
                          <Building2 className="h-3.5 w-3.5 text-[#3B82F6]" />
                          <span>Tegishli organ</span>
                        </div>
                        <div className="mt-1 text-sm font-semibold text-[#3B82F6]">
                          {analysis.tegishli_organ}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#1F2937] bg-[#0B0F19] p-3.5">
                      <div className="text-[11px] text-gray-500 mb-1">
                        AI Tahliliy tavsif
                      </div>
                      <p className="text-xs sm:text-sm text-gray-200 leading-relaxed">
                        {analysis.qisqa_tavsif}
                      </p>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-gray-500">
                      <span>
                        {selectedDistrict}, {selectedMahalla}
                      </span>
                      <span className="font-mono">
                        {analysis.source === "gemini"
                          ? `Gemini Vision (${analysis.model || "flash"})`
                          : "Smart AI Fallback"}
                      </span>
                    </div>
                  </>
                )}

                {!submittedId && (
                  <button
                    type="button"
                    onClick={handleConfirmAndPublish}
                    className="btn-sheen w-full flex items-center justify-center gap-2 rounded-xl bg-[#10B981] px-5 py-3 text-sm font-bold text-[#0B0F19] shadow-lg shadow-[#10B981]/20 hover:bg-[#059669] hover:text-white"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Tasdiqlash va xaritaga joylash</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
