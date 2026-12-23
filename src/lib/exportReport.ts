import { Incident } from "@/types/incident";

interface ClusterSummary {
  district: string;
  activeCount: number;
  avgRisk: number;
  topAgencies: string[];
}

function sanitizePdfText(value: string): string {
  return value
    .replace(/[\u2018\u2019\u02BC\u02BB`]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/•/g, "|")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function formatDateStamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function formatFileDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export async function exportIncidentsToPdf(
  incidents: Incident[],
  clusters: ClusterSummary[]
): Promise<void> {
  const [{ jsPDF }, autoTableModule] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const autoTable = autoTableModule.default;

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const now = new Date();
  const total = incidents.length;
  const highRisk = incidents.filter(
    (i) => i.status !== "Hal qilingan" && i.riskScore >= 80
  ).length;
  const inProgress = incidents.filter((i) => i.status === "Jarayonda").length;
  const resolved = incidents.filter((i) => i.status === "Hal qilingan").length;
  const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;

  // Header Banner
  doc.setFillColor(11, 15, 25);
  doc.rect(0, 0, 210, 32, "F");

  doc.setTextColor(59, 130, 246);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("BIRGA SAFE - AI SITUATSION MARKAZ | TOSHKENT", 14, 11);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.text("Rasmiy Tahliliy Xavfsizlik Hisoboti", 14, 19);

  doc.setTextColor(156, 163, 175);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(
    `Sana: ${formatDateStamp(now)}   |   Jami signallar: ${total}   |   Hal qilinish darajasi: ${resolutionRate}%`,
    14,
    26.5
  );

  // KPI Summary Cards
  const kpis = [
    { label: "Jami signallar", value: String(total), color: [59, 130, 246] as [number, number, number] },
    { label: "Yuqori xavf (80+)", value: String(highRisk), color: [239, 68, 68] as [number, number, number] },
    { label: "Jarayonda", value: String(inProgress), color: [245, 158, 11] as [number, number, number] },
    { label: "Hal qilingan", value: `${resolved} (${resolutionRate}%)`, color: [16, 185, 129] as [number, number, number] },
  ];

  const cardWidth = 43.5;
  kpis.forEach((kpi, index) => {
    const x = 14 + index * (cardWidth + 2.7);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, 38, cardWidth, 18, 2, 2, "FD");

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label, x + 3, 44);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(kpi.color[0], kpi.color[1], kpi.color[2]);
    doc.text(kpi.value, x + 3, 52.5);
  });

  let nextY = 63;

  // Section 1: Predictive Critical Clusters
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(17, 24, 39);
  doc.text("1. Prediktiv Kritik Klasterlar (3+ faol signal)", 14, nextY);
  nextY += 3;

  if (clusters.length > 0) {
    autoTable(doc, {
      startY: nextY,
      head: [["Tuman", "Faol signallar", "O'rtacha Risk", "Tavsiya etilgan organlar"]],
      body: clusters.map((c) => [
        sanitizePdfText(c.district),
        String(c.activeCount),
        `${c.avgRisk}/100`,
        sanitizePdfText(c.topAgencies.join(", ")),
      ]),
      styles: { fontSize: 8.5, cellPadding: 2.5 },
      headStyles: { fillColor: [239, 68, 68], textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [254, 242, 242] },
      margin: { left: 14, right: 14 },
    });
    const lastTable = (doc as unknown as { lastAutoTable?: { finalY?: number } })
      .lastAutoTable;
    nextY = (lastTable?.finalY ?? nextY + 24) + 8;
  } else {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(16, 185, 129);
    doc.text("Hozirda 3+ faol signal to'plangan kritik klasterlar mavjud emas.", 14, nextY + 5);
    nextY += 12;
  }

  // Section 2: Full Incident Registry
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(17, 24, 39);
  doc.text("2. Barcha Xavfsizlik Signallari Reyestri", 14, nextY);

  const sorted = [...incidents].sort((a, b) => b.riskScore - a.riskScore);
  autoTable(doc, {
    startY: nextY + 3,
    head: [["ID", "Muammo / Kategoriya", "Tuman / Mahalla", "Organ", "Risk", "Status"]],
    body: sorted.map((inc) => [
      sanitizePdfText(inc.id),
      sanitizePdfText(`${inc.title} (${inc.category})`),
      sanitizePdfText(`${inc.district}, ${inc.mahalla}`),
      sanitizePdfText(inc.agency),
      `${inc.riskScore}/100`,
      sanitizePdfText(inc.status),
    ]),
    styles: { fontSize: 7.5, cellPadding: 2.2, overflow: "linebreak" },
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: "bold" },
    columnStyles: {
      0: { cellWidth: 26, fontStyle: "bold" },
      1: { cellWidth: 58 },
      2: { cellWidth: 36 },
      3: { cellWidth: 26 },
      4: { cellWidth: 16, halign: "center" },
      5: { cellWidth: 20, halign: "center" },
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 14, right: 14 },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      doc.setFontSize(7.5);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `Birga Safe AI Situatsion Markaz (Toshkent) - Sahifa ${data.pageNumber} / ${pageCount}`,
        14,
        290
      );
    },
  });

  doc.save(`birga-safe-hisobot-${formatFileDate(now)}.pdf`);
}

export function exportIncidentsToCsv(incidents: Incident[]): void {
  const headers = [
    "ID",
    "Title",
    "Category",
    "District",
    "Mahalla",
    "Address",
    "Agency",
    "Risk Score",
    "Risk Level",
    "Status",
    "Upvotes",
    "Reporter",
    "Inspector Note",
    "Latitude",
    "Longitude",
    "Created At",
  ];

  const escapeCsv = (val: unknown) => {
    const str = String(val ?? "");
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = incidents.map((inc) =>
    [
      inc.id,
      inc.title,
      inc.category,
      inc.district,
      inc.mahalla,
      inc.address,
      inc.agency,
      inc.riskScore,
      inc.riskLevel,
      inc.status,
      inc.upvotes ?? 1,
      inc.reporter,
      inc.inspectorNote ?? "",
      inc.lat,
      inc.lng,
      inc.createdAt,
    ]
      .map(escapeCsv)
      .join(",")
  );

  const csvContent = "\uFEFF" + [headers.join(","), ...rows].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `birga-safe-signallar-${formatFileDate(new Date())}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
