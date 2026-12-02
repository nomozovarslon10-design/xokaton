import type { AccountStatus, Permission, PlanTier, Role } from "./lib/rbac";

export type Zone = { id: string; name: string; moisture: number | null };

export type Field = {
  id: string;
  name: string;
  area: number;
  crop: string;
  soil: string;
  planted: string;
  stage: string;
  lat: number;
  lon: number;
  locationSource: "village-estimate" | "map-pinned" | "manual-coordinate" | "geocoded";
  moisture: number | null;
  temperature: number | null;
  moistureSource?: "simulated" | "csv" | "none";
  temperatureSource?: "simulated" | "csv" | "none";
  moistureObservedAt?: string;
  temperatureObservedAt?: string;
  zones: Zone[];
};

export type FieldObservation = {
  id: string;
  fieldId: string;
  observedAt: string;
  source: "csv";
  soilMoisture?: number;
  soilTemperature?: number;
  airTemperature?: number;
  humidity?: number;
  battery?: number;
  signal?: number;
};

export type Device = {
  id: string;
  name: string;
  fieldId: string;
  status: "online" | "attention" | "offline" | "simulated";
  lastSeen: string;
  battery: number;
  signal: number;
  soilMoisture: number | null;
  soilTemperature: number | null;
  airTemperature: number | null;
  humidity: number | null;
  dataMode: "simulated" | "unconfigured";
};

export type IrrigationRecord = {
  id: string;
  fieldId: string;
  zone: string;
  date: string;
  duration: number;
  water: number;
  status: string;
  mode: string;
  hardwareActuated?: boolean;
};

export type BootstrapData = {
  fields: Field[];
  devices: Device[];
  observations: FieldObservation[];
  irrigation: IrrigationRecord[];
  dataMode: "measured" | "simulated" | "mixed" | "empty";
  aiMode: "unavailable" | "provider";
  platformFlags?: PlatformFeatureFlags;
};

export type WeatherDay = {
  time: string;
  weather_code: number;
  temperature_2m_max: number;
  temperature_2m_min: number;
  precipitation_probability_max: number;
  precipitation_sum: number;
  wind_speed_10m_max: number;
};

export type WeatherSnapshot = {
  latitude: number;
  longitude: number;
  elevation: number;
  timezone: string;
  current: {
    time: string;
    interval: number;
    temperature_2m: number;
    relative_humidity_2m: number;
    precipitation: number;
    wind_speed_10m: number;
    weather_code: number;
    soil_temperature_0cm: number | null;
    soil_temperature_6cm: number | null;
    soil_temperature_18cm: number | null;
    soil_temperature_54cm: number | null;
    soil_moisture_0_to_1cm: number | null;
    soil_moisture_1_to_3cm: number | null;
    soil_moisture_3_to_9cm: number | null;
    soil_moisture_9_to_27cm: number | null;
    soil_moisture_27_to_81cm: number | null;
  };
  daily: WeatherDay[];
};

export type AuthUser = {
  id: string;
  email: string;
  displayName: string;
};

export type AuthProfile = {
  user: AuthUser;
  role: Role;
  permissions: Permission[];
  plan: PlanTier;
  status: AccountStatus;
  mode: string;
};

export type PlatformUserRecord = {
  id: string;
  email: string;
  displayName: string;
  role: Role;
  plan: PlanTier;
  status: AccountStatus;
  fieldsCount: number;
  totalArea: number;
  devicesCount: number;
  observationsCount: number;
  irrigationCount: number;
  createdAt: string;
  lastActiveAt: string;
};

export type PlatformAuditLog = {
  id: string;
  actorId: string;
  actorEmail: string;
  actorRole: Role;
  action: string;
  targetType: string;
  targetId: string;
  severity: "info" | "warning" | "critical";
  metadata: Record<string, unknown>;
  createdAt: string;
};

export type PlatformPlanConfig = {
  maxFields: number;
  maxDevices: number;
  aiQueriesPerDay: number;
  autopilotAccess: boolean;
  priceMonthlyUsd: number;
};

export type PlatformFeatureFlags = {
  aiAssistantEnabled: boolean;
  csvImportEnabled: boolean;
  maintenanceMode: boolean;
  telegramAlertsEnabled: boolean;
};

export type PlatformPlansState = {
  featureFlags: PlatformFeatureFlags;
  plans: Record<PlanTier, PlatformPlanConfig>;
};

export type AdminOverviewData = {
  totals: {
    tenants: number;
    activeTenants: number;
    suspendedTenants: number;
    superAdmins: number;
    totalFields: number;
    totalAreaHa: number;
    totalDevices: number;
    simulatedDevices: number;
    unconfiguredDevices: number;
    totalObservations: number;
    totalIrrigationIntents: number;
  };
  planBreakdown: Array<{ plan: PlanTier; count: number }>;
  cropBreakdown: Array<{ crop: string; count: number; areaHa: number }>;
  systemHealth: {
    mode: string;
    supabaseConfigured: boolean;
    aiConfigured: boolean;
    localDemoEnabled: boolean;
    uptimeSeconds: number;
  };
  featureFlags: PlatformFeatureFlags;
  recentLogs: PlatformAuditLog[];
};

export type AdminTelemetryData = {
  devices: Array<Device & { ownerEmail: string; ownerName: string; fieldName: string }>;
  irrigation: Array<IrrigationRecord & { ownerEmail: string; ownerName: string; fieldName: string }>;
};

export type AdminWorkspaceDetail = {
  tenant: PlatformUserRecord;
  fields: Field[];
  devices: Device[];
  observationsCount: number;
  irrigation: IrrigationRecord[];
};
