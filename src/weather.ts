import type { WeatherSnapshot } from "./types";

export async function fetchWeather(lat: number, lon: number, signal?: AbortSignal): Promise<WeatherSnapshot> {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: "temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code,soil_temperature_0cm,soil_temperature_6cm,soil_temperature_18cm,soil_temperature_54cm,soil_moisture_0_to_1cm,soil_moisture_1_to_3cm,soil_moisture_3_to_9cm,soil_moisture_9_to_27cm,soil_moisture_27_to_81cm",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max",
    timezone: "auto",
    forecast_days: "7",
  }).toString();
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Weather service returned ${response.status}.`);
  const json = await response.json();
  if (!json.current || !json.daily?.time || !json.current.time) throw new Error("Weather service returned incomplete forecast data.");
  return {
    latitude: json.latitude,
    longitude: json.longitude,
    elevation: json.elevation,
    timezone: json.timezone,
    current: json.current,
    daily: json.daily.time.map((time: string, index: number) => ({
      time,
      weather_code: json.daily.weather_code[index],
      temperature_2m_max: json.daily.temperature_2m_max[index],
      temperature_2m_min: json.daily.temperature_2m_min[index],
      precipitation_probability_max: json.daily.precipitation_probability_max[index],
      precipitation_sum: json.daily.precipitation_sum[index],
      wind_speed_10m_max: json.daily.wind_speed_10m_max[index],
    })),
  };
}

export function weatherCodeLabel(code: number) {
  if (code === 0) return "Clear sky";
  if (code === 1) return "Mainly clear";
  if (code === 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if ([45, 48].includes(code)) return "Fog";
  if ([51, 53, 55, 56, 57].includes(code)) return "Drizzle";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "Rain showers";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "Snow";
  if ([95, 96, 99].includes(code)) return "Thunderstorm";
  return "Conditions unavailable";
}
