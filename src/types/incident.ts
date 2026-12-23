export type IncidentCategory =
  | "Yo'l xavfsizligi"
  | "Yoritish"
  | "Ochiq quduq";

export type IncidentStatus = "Yangi" | "Jarayonda" | "Hal qilingan";

export type ResponsibleAgency =
  | "IIV"
  | "YHXB"
  | "FVV"
  | "Obodonlashtirish"
  | "Elektr tarmoqlari";

export type RiskLevelText = "Past" | "O'rta" | "Yuqori";

export interface Incident {
  id: string;
  title: string;
  category: IncidentCategory;
  subType: string;
  riskScore: number; // 0 - 100
  riskLevel: RiskLevelText;
  agency: ResponsibleAgency;
  district: string;
  mahalla: string;
  address: string;
  lat: number;
  lng: number;
  status: IncidentStatus;
  description: string;
  createdAt: string;
  imageUrl?: string | null;
  aiConfidence: number;
  reporter: string;
  reporterEmail?: string;
  upvotes?: number;
  inspectorNote?: string;
  resolvedAt?: string | null;
}

export interface AIAnalysisResult {
  muammo_turi: string;
  kategoriya?: IncidentCategory;
  xavf_darajasi: number;
  daraja_matni: RiskLevelText;
  tegishli_organ: ResponsibleAgency;
  qisqa_tavsif: string;
  source?: "gemini" | "fallback";
  model?: string;
  warning?: string;
}

export interface DistrictInfo {
  name: string;
  lat: number;
  lng: number;
  mahallas: string[];
}
