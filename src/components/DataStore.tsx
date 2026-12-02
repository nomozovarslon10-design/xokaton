import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "../api";
import type { BootstrapData, Device, Field, IrrigationRecord } from "../types";

type Store = BootstrapData & {
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
  addField: (field: Omit<Field, "id" | "zones">) => Promise<void>;
  editField: (field: Field) => Promise<void>;
  removeField: (id: string) => Promise<void>;
  addDevice: (device: { name: string; fieldId: string }) => Promise<void>;
  removeDevice: (id: string) => Promise<void>;
  addIrrigation: (record: IrrigationRecord) => void;
};

const empty: BootstrapData = { fields: [], devices: [], observations: [], irrigation: [], dataMode: "empty", aiMode: "unavailable" };
const DataContext = createContext<Store | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<BootstrapData>(empty);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const next = await api.bootstrap();
      setData({ ...next, observations: Array.isArray(next.observations) ? next.observations : [] });
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load farm data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const addField = useCallback(async (field: Omit<Field, "id" | "zones">) => {
    const created = await api.createField(field);
    setData((current) => ({ ...current, fields: [...current.fields, created] }));
  }, []);
  const editField = useCallback(async (field: Field) => {
    const updated = await api.updateField(field.id, field);
    setData((current) => ({ ...current, fields: current.fields.map((item) => item.id === field.id ? updated : item) }));
  }, []);
  const removeField = useCallback(async (id: string) => {
    await api.deleteField(id);
    setData((current) => ({ ...current, fields: current.fields.filter((item) => item.id !== id), devices: current.devices.filter((item) => item.fieldId !== id) }));
  }, []);
  const addDevice = useCallback(async (device: { name: string; fieldId: string }) => {
    const created = await api.createDevice(device);
    setData((current) => ({ ...current, devices: [...current.devices, created] }));
  }, []);
  const removeDevice = useCallback(async (id: string) => {
    await api.deleteDevice(id);
    setData((current) => ({ ...current, devices: current.devices.filter((item) => item.id !== id) }));
  }, []);
  const addIrrigation = useCallback((record: IrrigationRecord) => {
    setData((current) => ({ ...current, irrigation: [record, ...current.irrigation] }));
  }, []);

  const store = useMemo(() => ({ ...data, loading, error, refresh, addField, editField, removeField, addDevice, removeDevice, addIrrigation }), [data, loading, error, refresh, addField, editField, removeField, addDevice, removeDevice, addIrrigation]);
  return <DataContext.Provider value={store}>{children}</DataContext.Provider>;
}

export function useFarmData() {
  const context = useContext(DataContext);
  if (!context) throw new Error("useFarmData must be used within DataProvider");
  return context;
}

export function fieldForDevice(device: Device, fields: Field[]) {
  return fields.find((field) => field.id === device.fieldId)?.name || "Unassigned";
}
