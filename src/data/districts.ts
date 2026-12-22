import { DistrictInfo } from "@/types/incident";

export const TASHKENT_CENTER: [number, number] = [41.3111, 69.2797];

export const TASHKENT_DISTRICTS: DistrictInfo[] = [
  {
    name: "Chilonzor",
    lat: 41.2858,
    lng: 69.2036,
    mahallas: ["Novza", "Chilonzor-7", "Qatortol", "Lutfiy", "Do'mbirobod"],
  },
  {
    name: "Yunusobod",
    lat: 41.3645,
    lng: 69.2886,
    mahallas: ["Bodomzor", "Minor", "Yunusobod-11", "Shahriston", "Ahmad Donish"],
  },
  {
    name: "Mirzo Ulug'bek",
    lat: 41.3282,
    lng: 69.3422,
    mahallas: ["Buyuk Ipak Yo'li", "Qorasuv-4", "Darxon", "Yalang'och", "TTZ-2"],
  },
  {
    name: "Shayxontohur",
    lat: 41.3264,
    lng: 69.2427,
    mahallas: ["Labzak", "Chorsu", "Kukcha", "Samarqand Darvoza", "Sebzor"],
  },
  {
    name: "Olmazor",
    lat: 41.3519,
    lng: 69.2185,
    mahallas: ["Beruniy", "Qoraqamish-2/4", "Sag'bon", "Tinchlik", "Chig'atoy"],
  },
  {
    name: "Mirobod",
    lat: 41.2929,
    lng: 69.2768,
    mahallas: ["Oybek", "Mirobod", "Qo'yliq ota", "Farg'ona yo'li", "Ming o'rik"],
  },
  {
    name: "Yakkasaroy",
    lat: 41.2825,
    lng: 69.2572,
    mahallas: ["Shota Rustaveli", "Boshliq", "Rakat", "Qushbegi", "Yakkasaroy"],
  },
  {
    name: "Yashnobod",
    lat: 41.2923,
    lng: 69.3358,
    mahallas: ["Aviasozlar", "Tuzel-2", "Ohangaron", "Do'stlik", "Parkent"],
  },
  {
    name: "Sergeli",
    lat: 41.2244,
    lng: 69.2226,
    mahallas: ["Sergeli-6", "Yangi Sergeli", "Qipchoq", "Choshtepa"],
  },
  {
    name: "Uchtepa",
    lat: 41.2974,
    lng: 69.1744,
    mahallas: ["Farhod", "Lutfiy-12", "Beshqayrag'och", "Katta Qa'ni"],
  },
  {
    name: "Bektemir",
    lat: 41.2202,
    lng: 69.3324,
    mahallas: ["Rohat", "Suvsoz", "Husayn Boyqaro"],
  },
  {
    name: "Yangihayot",
    lat: 41.2098,
    lng: 69.2072,
    mahallas: ["Sputnik-8", "Yangi Darxon", "Navqiron"],
  },
];

export function findNearestDistrict(lat: number, lng: number): DistrictInfo {
  let nearest = TASHKENT_DISTRICTS[0];
  let minDist = Infinity;

  for (const d of TASHKENT_DISTRICTS) {
    const dist = Math.hypot(d.lat - lat, d.lng - lng);
    if (dist < minDist) {
      minDist = dist;
      nearest = d;
    }
  }
  return nearest;
}
