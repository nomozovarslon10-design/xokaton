export type PlaceSearchResult = {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  admin1?: string;
  timezone?: string;
};

export async function searchPlaces(query: string, signal?: AbortSignal): Promise<PlaceSearchResult[]> {
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.search = new URLSearchParams({
    name: query.trim(),
    count: "8",
    language: "uz",
    format: "json",
  }).toString();
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Location search returned ${response.status}.`);
  const result = await response.json();
  return Array.isArray(result.results) ? result.results : [];
}
