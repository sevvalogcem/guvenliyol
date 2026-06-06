import Papa from "papaparse";
import { LocationData } from "../types";

const CSV_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vRVVmLbJ4PZ13LLt8QCoi1Ioy4SF2WWvpmz6XgDN4CdKJalNYQ8GhBB7iCcUbZ8dp84MEAhJFbH4b77/pub?output=csv";

// Sütun adları: Mekan Adı, MekanTürü, Adres, İlçe Adı, Enlem, Boylam, gorsel_url

/**
 * PHOTO_OVERRIDES
 * Google Sheets'te web sayfası URL'si olan (doğrudan görsel olmayan) veya
 * referrer kısıtlaması nedeniyle yüklenemeyen lokasyonlar için
 * doğrudan render edilebilir görsel URL'leri.
 *
 * Sorun türleri:
 * A) Web sayfası URL'si: medicana.com.tr, yelp.com, yandex.com.tr, intclinics.com gibi
 *    HTML sayfaları → <img src="..."> olarak render edilemez.
 * B) Süresi dolmuş / referrer kısıtlı lh3.googleusercontent.com Google Haritalar tokenleri
 *    → tarayıcıda "no-referrer" ile de yüklenemiyor.
 */


// Helper to check if a value is truthy (evet, var, true, vb.)
function isYes(val: string): boolean {
  if (!val) return false;
  const lower = val.toLowerCase().trim();
  return lower === "evet" || lower === "var" || lower === "true" || lower === "1";
}

function parseScore(val: string): number {
  if (!val) return 0;
  const num = parseInt(val, 10);
  return isNaN(num) ? 0 : num;
}

// Koordinat düzeltici: 410.264 gibi hatalı değerleri 41.0264'e çevirir
function fixCoord(val: string): number | undefined {
  if (!val) return undefined;
  const cleaned = String(val).replace(/\s/g, "").split(",")[0]; // virgülden önceyi al
  const num = parseFloat(cleaned);
  if (isNaN(num)) return undefined;
  // Enlem için >90 veya boylam için >180 ise 10'a böl (örn. 410.264 → 41.0264)
  if (Math.abs(num) > 180) return num / 10;
  return num;
}

// MekanTürü değerinden facilityType türet
function getFacilityType(
  mekanTuru: string,
  mekanAdi: string
): LocationData["facilityType"] {
  const t = mekanTuru.toLowerCase().trim();
  const n = mekanAdi.toLowerCase();

  // MekanTürü'ne göre öncelikli eşleme
  if (t.includes("itfaiye")) return "itfaiye";
  if (t.includes("hastane")) return "saglik";
  if (t.includes("akaryakıt") || t.includes("akaryakit") || t.includes("petrol")) return "benzinlik";
  if (
    t.includes("emniyet") ||
    t.includes("polis") ||
    t.includes("karakol")
  ) return "polis";
  if (
    t.includes("büfe") ||
    t.includes("bufe") ||
    t.includes("restaurant") ||
    t.includes("restoran") ||
    t.includes("kafe") ||
    t.includes("cafe") ||
    t.includes("çorba") ||
    t.includes("işkembe") ||
    t.includes("iskembe") ||
    t.includes("kokoreç") ||
    t.includes("kokorec") ||
    t.includes("market")
  ) return "food";

  // Mekan adına göre fallback
  if (n.includes("itfaiye")) return "itfaiye";
  if (
    n.includes("hastane") ||
    n.includes("hospital") ||
    n.includes("sağlık") ||
    n.includes("saglik") ||
    n.includes("medikal") ||
    n.includes("acıbadem") ||
    n.includes("florence") ||
    n.includes("medicana") ||
    n.includes("memorial") ||
    n.includes("avicenna") ||
    n.includes("dünyagöz") ||
    n.includes("medical park")
  ) return "saglik";
  if (
    n.includes("shell") ||
    n.includes("opet") ||
    n.includes("total") ||
    n.includes("petrol") ||
    n.includes("bp ") ||
    n.includes("bp/") ||
    n.includes("aytemiz")
  ) return "benzinlik";
  if (
    n.includes("polis") ||
    n.includes("emniyet") ||
    n.includes("karakol") ||
    n.includes("çevik kuvvet")
  ) return "polis";
  if (
    n.includes("büfe") ||
    n.includes("bufe") ||
    n.includes("restoran") ||
    n.includes("restaurant") ||
    n.includes("kafe") ||
    n.includes("cafe") ||
    n.includes("çorba") ||
    n.includes("iskembe") ||
    n.includes("kokoreç") ||
    n.includes("tantuni") ||
    n.includes("kebap") ||
    n.includes("çınaraltı")
  ) return "food";

  return "standart";
}

export async function fetchLocations(): Promise<LocationData[]> {
  return new Promise((resolve, reject) => {
    const cacheBuster = Date.now();
    const csvWithCacheBuster = `${CSV_URL}&_t=${cacheBuster}`;

    Papa.parse(csvWithCacheBuster, {
      download: true,
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const parsedData: LocationData[] = results.data
          .map((row: any, index: number) => {
            // ── Sütun eşlemesi (yeni şema öncelikli, eski şema fallback) ──
            const name =
              (row["Mekan Adı"] || row["İsim"] || row["Ad"] || "").trim();
            if (!name) return null; // Boş satırları atla

            const address = (row["Adres"] || row["Konum"] || "").trim();
            const district = (row["İlçe Adı"] || row["İlçe"] || row["Ilce"] || "").trim();

            // Yeni tabloda bu sütunlar yok → güvenli varsayılanlar
            const lightingStatus =
              row["Aydınlatma Durumu"] || row["Aydınlatma"] || "";
            const score = row["Güvenlik Puanı"] || row["Puan"] || "0";
            const cameraPresence =
              row["Kamera Varlığı"] || row["Kamera"] || row["Güvenlik Kamerası"] || "";
            const comments =
              row["Kullanıcı Yorumları"] || row["Yorumlar"] || row["Yorum"] || "";

            // Kategori: yeni tabloda "MekanTürü", eski tabloda "Kategori" / "Mekan Türü"
            const rawCategory =
              row["MekanTürü"] ||
              row["Mekan Türü"] ||
              row["Kategori"] ||
              row["Tür"] ||
              "";
            const categoryName = String(rawCategory).trim();

            // Koordinatlar: yeni tabloda doğrudan Enlem/Boylam sütunları var
            let lat: number | undefined;
            let lng: number | undefined;
            if (row["Enlem"] && row["Boylam"]) {
              lat = fixCoord(row["Enlem"]);
              lng = fixCoord(row["Boylam"]);
            } else if (row["Koordinatlar"]) {
              const coords = String(row["Koordinatlar"]).split(",");
              if (coords.length >= 2) {
                lat = fixCoord(coords[0]);
                lng = fixCoord(coords[1]);
              }
            }

            // Görsel URL: yeni tabloda "gorsel_url" sütunu
            let rawImageUrl =
              row["gorsel_url"] ||
              row["Gorsel_URL"] ||
              row["Görsel URL"] ||
              row["Görsel"] ||
              row["Fotoğraf"] ||
              row["Resim"] ||
              row["Image"] ||
              "";
            let imageUrl = String(rawImageUrl).trim();

            // Wikipedia Dosya/File sayfalarını doğrudan görsele (Special:FilePath) yönlendir
            if (imageUrl.includes("wikipedia.org/wiki/Dosya:")) {
              imageUrl = imageUrl.replace("/wiki/Dosya:", "/wiki/Special:FilePath/");
            } else if (imageUrl.includes("wikipedia.org/wiki/File:")) {
              imageUrl = imageUrl.replace("/wiki/File:", "/wiki/Special:FilePath/");
            }

            // Web sayfası URL'sini tespit et (görsel değil) → boşalt ki fallback ikonu çıksın
            const isWebPage =
              imageUrl &&
              !imageUrl.match(/\.(jpg|jpeg|png|gif|webp|svg|avif)(\?|$)/i) &&
              !imageUrl.includes("encrypted-tbn0.gstatic.com") &&
              !imageUrl.includes("lh3.googleusercontent.com") &&
              !imageUrl.includes("googleusercontent.com") &&
              !imageUrl.includes("drive.google.com") &&
              !imageUrl.includes("ibb.gov.tr") &&
              !imageUrl.includes("wikipedia.org/wiki/Special:FilePath");
            
            if (isWebPage) imageUrl = "";

            // Google Drive doğrudan link dönüşümü
            if (imageUrl.includes("drive.google.com/open?id=")) {
              const match = imageUrl.match(/id=([a-zA-Z0-9_-]+)/);
              if (match?.[1]) {
                imageUrl = `https://drive.google.com/uc?export=view&id=${match[1]}`;
              }
            } else if (imageUrl.includes("drive.google.com/file/d/")) {
              const match = imageUrl.match(/\/d\/([a-zA-Z0-9_-]+)/);
              if (match?.[1]) {
                imageUrl = `https://drive.google.com/uc?export=view&id=${match[1]}`;
              }
            }

            // Cache bypass (Google ve Wiki linklerinde 400 hatası veya CORS problemleri yaşamamak için onlara _cb eklemiyoruz)
            if (imageUrl && !imageUrl.includes("googleusercontent.com") && !imageUrl.includes("gstatic.com") && !imageUrl.includes("wikipedia.org") && !imageUrl.includes("wikimedia.org")) {
              imageUrl += imageUrl.includes("?")
                ? `&_cb=${cacheBuster}`
                : `?_cb=${cacheBuster}`;
            }

            // facilityType: MekanTürü ve mekan adı üzerinden akıllı türetme
            const facilityType = getFacilityType(categoryName, name);
            
            if (name.includes("Tandoğan") || name.includes("Hastanesi")) {
              console.log(`[DEBUG] ${name} -> Final Image URL: ${imageUrl}`);
            }

            return {
              id: `loc-${index}`,
              name,
              address,
              district,
              safetyScore: parseScore(score),
              lightingStatus,
              hasCamera: isYes(String(cameraPresence)),
              comments,
              facilityType,
              categoryName,
              imageUrl,
              lat,
              lng,
            } as LocationData;
          })
          .filter((loc): loc is LocationData => loc !== null);

        // Geçerli lokasyonlar: adres VEYA koordinat VEYA standart dışı tesis
        const validLocations = parsedData.filter(
          (loc) =>
            loc.address.length > 0 ||
            (loc.lat !== undefined && loc.lng !== undefined) ||
            loc.facilityType !== "standart"
        );

        // Adres yoksa mekan adını fallback adres olarak kullan
        validLocations.forEach((loc) => {
          if (!loc.address) {
            loc.address = loc.name;
          }
        });

        // Mükerrer temizleme: aynı (name + address) kombinasyonu birden fazla kez varsa ilkini tut
        const seen = new Set<string>();
        const deduped = validLocations.filter((loc) => {
          const key = `${loc.name.toLowerCase().trim()}||${loc.address.toLowerCase().trim()}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });

        resolve(deduped);
      },
      error: (error) => {
        console.error("CSV parse error:", error);
        reject(error);
      },
    });
  });
}

// Simple local cache for geocoding
const CACHE_KEY = "geocode_cache_v1";

export async function geocodeAddress(address: string, appendIstanbul: boolean = false): Promise<{ lat: number; lng: number } | null> {
  let cache: Record<string, { lat: number; lng: number }> = {};
  
  try {
    cache = JSON.parse(localStorage.getItem(CACHE_KEY) || "{}");
    if (cache[address]) {
      return cache[address];
    }
  } catch (e) {
    console.warn("Failed to read cache", e);
  }

  const queryStr = appendIstanbul && !address.toLowerCase().includes("istanbul") && !address.toLowerCase().includes("türkiye")
    ? address + ", İstanbul, Türkiye"
    : address;

  const addressWithoutNo = queryStr.replace(/No:\s*\d+[a-zA-Z]*(\/\d+)?/gi, '');
  
  const attempts = [
    queryStr,
    addressWithoutNo,
    addressWithoutNo.replace(/,\s*[a-zA-ZğüşıöçĞÜŞİÖÇ\s]+\s+(Sk\.|Sokak?|Cd\.|Caddesi)/gi, ''),
    queryStr.split(',').slice(-2).join(',').trim(), 
    queryStr.split(',').pop()?.trim() || queryStr 
  ];

  for (const q of attempts) {
    if (!q || q.trim().length === 0) continue;

    try {
      // Primary: Nominatim
      const url = new URL("https://nominatim.openstreetmap.org/search");
      url.searchParams.append("q", q);
      url.searchParams.append("format", "json");
      url.searchParams.append("limit", "1");
      url.searchParams.append("countrycodes", "tr");
      
      let res;
      try {
        res = await fetch(url.toString(), {
          headers: { "Accept-Language": "tr-TR,tr;q=0.9,en;q=0.8" }
        });
      } catch (networkErr) {
        // Fallback: Photon API if Nominatim is fully blocking via CORS or Network
        console.warn("Nominatim block/error, trying Photon API fallback for:", q);
        const photonUrl = new URL("https://photon.komoot.io/api/");
        photonUrl.searchParams.append("q", q);
        photonUrl.searchParams.append("limit", "1");
        
        const pref = await fetch(photonUrl.toString());
        const pdata = await pref.json();
        
        if (pdata && pdata.features && pdata.features.length > 0) {
          const coords = { 
            lat: pdata.features[0].geometry.coordinates[1], 
            lng: pdata.features[0].geometry.coordinates[0] 
          };
          cache[address] = coords;
          try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch(e){}
          await new Promise((r) => setTimeout(r, 1000));
          return coords;
        }
        throw networkErr; // Rethrow if photon also fails to find anything
      }
      
      const text = await res.text();
      let data = [];
      try { data = JSON.parse(text); } catch (e) { }

      if (data && data.length > 0) {
        const coords = { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
        cache[address] = coords;
        try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch (e) {}
        
        await new Promise((r) => setTimeout(r, 1100));
        return coords;
      }

      await new Promise((r) => setTimeout(r, 1100));
    } catch (err) {
      console.error("Geocoding failed for query:", q, err);
      await new Promise((r) => setTimeout(r, 2000)); 
    }
  }

  console.warn("Could not geocode even after reducing address:", address);
  return null;
}
