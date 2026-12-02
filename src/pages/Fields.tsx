import { useEffect, useMemo, useRef, useState } from "react";
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { ChevronDown, ChevronUp, Edit3, Leaf, MapPin, Plus, Search, Trash2 } from "lucide-react";
import { useFarmData } from "../components/DataStore";
import { Button, Card, CardHeader, DemoNotice, EmptyState, Modal, PageTitle, StatusPill } from "../components/Shared";
import { useToast } from "../components/Toast";
import type { Field, Zone } from "../types";
import { searchPlaces, type PlaceSearchResult } from "../geocoding";
import { Input, SelectInput } from "../components/ui/input";
import { cn } from "@/lib/utils";

const crops = ["Apple", "Cotton", "Wheat", "Winter wheat", "Maize", "Tomato", "Grapes", "Other"];
const soils = ["Loam", "Sandy loam", "Clay loam", "Silt", "Sandy", "Clay", "Bo‘z tuproq", "Other"];
const growthStages = ["Planting", "Emergence", "Vegetative", "Flowering", "Fruit development", "Grain filling", "Harvest"];
const markerIcon = L.divIcon({ className: "field-pin", html: '<span class="field-pin-dot"></span>', iconSize: [20, 20], iconAnchor: [10, 10] });

function MapPicker({ onPick }: { onPick?: (lat: number, lon: number) => void }) {
  useMapEvents({
    click(event) {
      onPick?.(Number(event.latlng.lat.toFixed(5)), Number(event.latlng.lng.toFixed(5)));
    },
  });
  return null;
}

function MapViewUpdater({ center, zoom }: { center: [number, number]; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom, { animate: false });
  }, [map, center[0], center[1], zoom]);
  return null;
}

function FieldMap({
  fields,
  selected,
  onSelect,
  onPick,
  pickLocation,
  pickMode = false,
  height = "400px",
}: {
  fields: Field[];
  selected?: string;
  onSelect?: (id: string) => void;
  onPick?: (lat: number, lon: number) => void;
  pickLocation?: [number, number];
  pickMode?: boolean;
  height?: string;
}) {
  const active = fields.find((field) => field.id === selected);
  const center: [number, number] = active ? [active.lat, active.lon] : fields[0] ? [fields[0].lat, fields[0].lon] : [41.2995, 69.2401];
  const mapCenter = pickMode && pickLocation ? pickLocation : center;

  return (
    <div className={cn("leaflet-shell", pickMode && "pick-mode")} style={{ height }}>
      <MapContainer center={center} zoom={pickMode ? 14 : 11} scrollWheelZoom className="leaflet-map">
        <MapViewUpdater center={mapCenter} zoom={pickMode ? 14 : 11} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapPicker onPick={pickMode ? onPick : undefined} />
        {fields.map((field) => (
          <span key={field.id}>
            <Circle
              center={[field.lat, field.lon]}
              radius={Math.max(120, Math.sqrt((field.area * 10_000) / Math.PI))}
              pathOptions={{
                color: selected === field.id ? "#2d7452" : "#86aa72",
                fillColor: selected === field.id ? "#85b27b" : "#b9d19a",
                fillOpacity: selected === field.id ? 0.3 : 0.19,
                weight: 1.5,
              }}
              eventHandlers={{ click: () => onSelect?.(field.id) }}
            />
            <Marker position={[field.lat, field.lon]} icon={markerIcon} eventHandlers={{ click: () => onSelect?.(field.id) }}>
              <Popup>
                <strong>{field.name}</strong>
                <br />
                {field.crop} · {field.area} ha
                <br />
                {field.moisture === null
                  ? "No moisture reading"
                  : `${field.moistureSource === "csv" ? "CSV moisture" : "Measured moisture"}: ${field.moisture}%`}
              </Popup>
            </Marker>
          </span>
        ))}
        {pickMode && pickLocation && (
          <Marker position={pickLocation} icon={markerIcon}>
            <Popup>Selected field location</Popup>
          </Marker>
        )}
      </MapContainer>
      {pickMode && (
        <div className="liquid-glass-strong absolute bottom-3 left-3 z-[400] inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold">
          <MapPin className="h-3.5 w-3.5 text-emerald-600" /> Click map to set field coordinates
        </div>
      )}
      {!pickMode && (
        <div className="liquid-glass-strong absolute bottom-3 left-3 z-[400] inline-flex items-center gap-3 rounded-full px-3 py-1 text-[11px] font-medium">
          <span className="inline-flex items-center gap-1.5">
            <i className="h-2 w-2 rounded-full bg-emerald-600" /> Approx. field footprint
          </span>
          <span className="text-muted-foreground">OpenStreetMap</span>
        </div>
      )}
    </div>
  );
}

export function Fields() {
  const { fields, addField, editField, removeField, loading } = useFarmData();
  const notify = useToast();
  const [query, setQuery] = useState("");
  const [cropFilter, setCropFilter] = useState("All crops");
  const [selectedId, setSelectedId] = useState(fields[0]?.id || "");
  const [expandedId, setExpandedId] = useState("");
  const [editing, setEditing] = useState<Field | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const filteredFields = useMemo(
    () =>
      fields.filter(
        (field) =>
          (cropFilter === "All crops" || field.crop === cropFilter) &&
          `${field.name} ${field.crop} ${field.soil}`.toLowerCase().includes(query.toLowerCase()),
      ),
    [fields, cropFilter, query],
  );
  const cropsInUse = Array.from(new Set(fields.map((field) => field.crop)));

  function openCreate() {
    setEditing(null);
    setModalOpen(true);
  }
  function openEdit(field: Field) {
    setEditing(field);
    setModalOpen(true);
  }
  async function handleDelete(field: Field) {
    if (!window.confirm(`Remove ${field.name} and its assigned devices from the workspace?`)) return;
    try {
      await removeField(field.id);
      if (selectedId === field.id) setSelectedId(fields.find((item) => item.id !== field.id)?.id || "");
      notify(`${field.name} removed from the workspace.`);
    } catch (reason) {
      notify(reason instanceof Error ? reason.message : "Could not delete the field.", "error");
    }
  }

  return (
    <div className="space-y-5">
      <PageTitle
        eyebrow="FARM STRUCTURE"
        title="Fields & zones"
        description="Map your operation, organize growing areas and keep crop details in one place."
        action={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> Add field
          </Button>
        }
      />
      <DemoNotice>
        Crop, area, soil and planting details are from your information. Edit each field and click its exact point on the map. Moisture readings show their source: CSV-imported observations or clearly marked demo estimates.
      </DemoNotice>

      <div className="grid gap-4 lg:grid-cols-12 items-start">
        <Card className="lg:col-span-7 space-y-3">
          <CardHeader
            title="Farm map"
            subtitle={`${fields.length} fields · OpenStreetMap`}
            action={<StatusPill tone="green">Map ready</StatusPill>}
          />
          <FieldMap fields={fields} selected={selectedId} onSelect={setSelectedId} height="520px" />
          {!fields.length && <p className="text-xs text-muted-foreground text-center pt-1">Add your first field to see it on the map.</p>}
        </Card>

        <Card className="lg:col-span-5 space-y-4">
          <CardHeader
            title="Your fields"
            subtitle={`${fields.length} field${fields.length === 1 ? "" : "s"} in this workspace`}
            action={
              <span className="rounded-full bg-emerald-500/12 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                {fields.reduce((sum, field) => sum + field.area, 0).toFixed(1)} ha
              </span>
            }
          />

          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-3" />
              <Input
                className="pl-9"
                placeholder="Search fields…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <SelectInput
              aria-label="Filter by crop"
              className="sm:w-36"
              value={cropFilter}
              onChange={(event) => setCropFilter(event.target.value)}
            >
              <option>All crops</option>
              {cropsInUse.map((crop) => (
                <option key={crop}>{crop}</option>
              ))}
            </SelectInput>
          </div>

          <div className="space-y-2.5 max-h-[440px] overflow-y-auto pr-1">
            {filteredFields.map((field) => (
              <article
                key={field.id}
                className={cn(
                  "rounded-2xl border transition-all bg-background/55",
                  selectedId === field.id ? "border-emerald-500/60 ring-1 ring-emerald-500/25" : "border-border/60",
                )}
              >
                <button
                  type="button"
                  className="w-full flex items-center gap-3 p-3.5 text-left cursor-pointer"
                  onClick={() => {
                    setSelectedId(field.id);
                    setExpandedId(expandedId === field.id ? "" : field.id);
                  }}
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shrink-0">
                    <Leaf className="h-4 w-4" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <strong className="block text-sm font-bold truncate">{field.name}</strong>
                    <small className="text-xs text-muted-foreground">
                      {field.crop} · {field.area} ha
                    </small>
                  </span>
                  <span className="text-right shrink-0">
                    <strong className={cn("block text-xs font-extrabold", field.moisture !== null && field.moisture < 50 ? "text-amber-600" : "text-foreground")}>
                      {field.moisture === null ? "—" : `${field.moisture}%`}
                    </strong>
                    <small className="text-[10px] text-muted-foreground">
                      {field.moistureSource === "csv" ? "CSV" : field.moistureSource === "simulated" ? "Demo" : "No reading"}
                    </small>
                  </span>
                  {expandedId === field.id ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                </button>

                {expandedId === field.id && (
                  <div className="px-3.5 pb-3.5 pt-2 border-t border-border/50 space-y-3 text-xs">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <span className="text-[10px] font-bold uppercase text-muted-foreground">Soil type</span>
                        <strong className="block">{field.soil}</strong>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold uppercase text-muted-foreground">Growth stage</span>
                        <strong className="block">{field.stage}</strong>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold uppercase text-muted-foreground">Planted</span>
                        <strong className="block">
                          {field.planted ? new Date(`${field.planted}T12:00:00`).toLocaleDateString("uz-UZ", { month: "short", day: "numeric", year: "numeric" }) : "Not set"}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold uppercase text-muted-foreground">Coordinates</span>
                        <strong className="block font-mono text-[11px]">
                          {field.lat.toFixed(4)}, {field.lon.toFixed(4)}
                        </strong>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold uppercase text-muted-foreground">ZONES · {field.zones.length}</span>
                      <div className="space-y-1">
                        {field.zones.map((zone) => (
                          <div key={zone.id} className="flex items-center justify-between rounded-xl bg-muted/50 px-2.5 py-1.5">
                            <span className="font-medium">{zone.name}</span>
                            <StatusPill tone={zone.moisture === null ? "neutral" : "blue"}>
                              {zone.moisture === null ? "No measurement" : `${zone.moisture}%`}
                            </StatusPill>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <Button type="button" variant="outline" className="h-8 text-xs flex-1" onClick={() => openEdit(field)}>
                        <Edit3 className="h-3.5 w-3.5" /> Edit field
                      </Button>
                      <Button type="button" variant="danger" className="h-8 text-xs" onClick={() => void handleDelete(field)}>
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </Button>
                    </div>
                  </div>
                )}
              </article>
            ))}

            {!filteredFields.length && (
              <EmptyState
                title={loading ? "Loading fields" : "No matching fields"}
                description={loading ? "Your farm data is being prepared." : "Adjust your search or add a new field to get started."}
              />
            )}
          </div>
        </Card>
      </div>

      <FieldModal
        open={modalOpen}
        field={editing}
        fields={fields}
        onClose={() => setModalOpen(false)}
        onSave={async (values) => {
          try {
            if (editing) await editField({ ...editing, ...values });
            else await addField(values);
            setModalOpen(false);
            notify(editing ? "Field details updated." : "Field added to the workspace.");
          } catch (reason) {
            notify(reason instanceof Error ? reason.message : "Could not save this field.", "error");
            throw reason;
          }
        }}
      />
    </div>
  );
}

function FieldModal({
  open,
  field,
  fields,
  onClose,
  onSave,
}: {
  open: boolean;
  field: Field | null;
  fields: Field[];
  onClose: () => void;
  onSave: (values: Omit<Field, "id">) => Promise<void>;
}) {
  const [name, setName] = useState(field?.name || "");
  const [area, setArea] = useState(field?.area ?? 8);
  const [crop, setCrop] = useState(field?.crop || "Cotton");
  const [soil, setSoil] = useState(field?.soil || "Loam");
  const [planted, setPlanted] = useState(field?.planted || "");
  const [stage, setStage] = useState(field?.stage || "Vegetative");
  const [lat, setLat] = useState(field?.lat ?? 37.43861);
  const [lon, setLon] = useState(field?.lon ?? 67.22361);
  const [locationSource, setLocationSource] = useState<Field["locationSource"]>(field?.locationSource || "village-estimate");
  const [zones, setZones] = useState<Zone[]>(field?.zones || [{ id: `zone-${Date.now()}`, name: "Zone 1", moisture: null }]);
  const [zoneName, setZoneName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [placeQuery, setPlaceQuery] = useState("");
  const [placeResults, setPlaceResults] = useState<PlaceSearchResult[]>([]);
  const [placeSearchError, setPlaceSearchError] = useState("");
  const [placeSearchLoading, setPlaceSearchLoading] = useState(false);
  const searchController = useRef<AbortController | null>(null);

  async function handlePlaceSearch() {
    const query = placeQuery.trim();
    if (query.length < 2) {
      setPlaceSearchError("Enter a town, district or place name to search.");
      return;
    }
    searchController.current?.abort();
    const controller = new AbortController();
    searchController.current = controller;
    setPlaceSearchLoading(true);
    setPlaceSearchError("");
    setPlaceResults([]);
    try {
      const results = await searchPlaces(query, controller.signal);
      if (controller.signal.aborted) return;
      setPlaceResults(results);
      if (!results.length) setPlaceSearchError("No matching places found. Try a nearby town or use the map.");
    } catch (reason) {
      if (!controller.signal.aborted) setPlaceSearchError(reason instanceof Error ? reason.message : "Could not search for this place.");
    } finally {
      if (!controller.signal.aborted) setPlaceSearchLoading(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    setName(field?.name || "");
    setArea(field?.area ?? 8);
    setCrop(field?.crop || "Cotton");
    setSoil(field?.soil || "Loam");
    setPlanted(field?.planted || "");
    setStage(field?.stage || "Vegetative");
    setLat(field?.lat ?? 37.43861);
    setLon(field?.lon ?? 67.22361);
    setLocationSource(field?.locationSource || "village-estimate");
    setZones(field?.zones || [{ id: `zone-${Date.now()}`, name: "Zone 1", moisture: null }]);
    setError("");
    setPlaceQuery("");
    setPlaceResults([]);
    setPlaceSearchError("");
  }, [open, field]);
  useEffect(() => () => searchController.current?.abort(), []);

  function choosePlace(place: PlaceSearchResult) {
    setLat(Number(place.latitude.toFixed(5)));
    setLon(Number(place.longitude.toFixed(5)));
    setLocationSource("geocoded");
    setPlaceQuery([place.name, place.admin1, place.country].filter(Boolean).join(", "));
    setPlaceResults([]);
  }

  if (!open) return null;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (fields.some((item) => item.name.toLowerCase() === name.trim().toLowerCase() && item.id !== field?.id)) {
      setError("A field with this name already exists.");
      return;
    }
    if (!Number.isFinite(Number(area)) || Number(area) <= 0) {
      setError("Enter a field area greater than 0 hectares.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSave({
        name: name.trim(),
        area: Number(area),
        crop,
        soil,
        planted,
        stage,
        lat: Number(lat),
        lon: Number(lon),
        locationSource,
        moisture: field?.moisture ?? null,
        temperature: field?.temperature ?? null,
        moistureSource: field?.moistureSource ?? "none",
        temperatureSource: field?.temperatureSource ?? "none",
        moistureObservedAt: field?.moistureObservedAt,
        temperatureObservedAt: field?.temperatureObservedAt,
        zones,
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to save field.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title={field ? "Edit field details" : "Add a field"} eyebrow="FIELD SETUP" size="wide" onClose={onClose}>
      <form className="space-y-4" onSubmit={(event) => void submit(event)}>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="space-y-1 text-xs font-semibold">
            <span>Field name</span>
            <Input required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. North Orchard" />
          </label>
          <label className="space-y-1 text-xs font-semibold">
            <span>Area (hectares)</span>
            <Input type="number" required min="0.1" step="0.1" value={area} onChange={(event) => setArea(Number(event.target.value))} />
          </label>
          <label className="space-y-1 text-xs font-semibold">
            <span>Crop type</span>
            <SelectInput value={crop} onChange={(event) => setCrop(event.target.value)}>
              {crops.map((item) => <option key={item}>{item}</option>)}
            </SelectInput>
          </label>
          <label className="space-y-1 text-xs font-semibold">
            <span>Soil type</span>
            <SelectInput value={soil} onChange={(event) => setSoil(event.target.value)}>
              {soils.map((item) => <option key={item}>{item}</option>)}
            </SelectInput>
          </label>
          <label className="space-y-1 text-xs font-semibold">
            <span>Planting date</span>
            <Input type="date" value={planted} onChange={(event) => setPlanted(event.target.value)} />
          </label>
          <label className="space-y-1 text-xs font-semibold">
            <span>Growth stage</span>
            <SelectInput value={stage} onChange={(event) => setStage(event.target.value)}>
              {growthStages.map((item) => <option key={item}>{item}</option>)}
            </SelectInput>
          </label>
        </div>

        <div className="space-y-2 rounded-2xl border border-border/60 bg-background/50 p-3.5">
          <label htmlFor="place-search" className="block text-xs font-semibold">
            Find a town or place
          </label>
          <div className="flex gap-2">
            <Input
              id="place-search"
              value={placeQuery}
              onChange={(event) => {
                setPlaceQuery(event.target.value);
                setPlaceResults([]);
                setPlaceSearchError("");
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void handlePlaceSearch();
                }
              }}
              placeholder="e.g. Angor, Surxondaryo"
            />
            <Button type="button" variant="outline" onClick={() => void handlePlaceSearch()} disabled={placeSearchLoading || placeQuery.trim().length < 2}>
              <Search className="h-3.5 w-3.5" />
              {placeSearchLoading ? "Searching…" : "Search"}
            </Button>
          </div>
          {placeSearchError && <p className="text-xs text-amber-700 dark:text-amber-300">{placeSearchError}</p>}
          {placeResults.length > 0 && (
            <div className="rounded-xl border border-border bg-popover divide-y divide-border max-h-40 overflow-y-auto" role="listbox">
              {placeResults.map((place) => (
                <button
                  type="button"
                  key={place.id}
                  onClick={() => choosePlace(place)}
                  className="w-full px-3 py-2 text-left text-xs hover:bg-muted flex items-center justify-between cursor-pointer"
                >
                  <strong>{place.name}</strong>
                  <span className="text-muted-foreground">{[place.admin1, place.country].filter(Boolean).join(", ")}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1 text-xs font-semibold">
            <span>Latitude</span>
            <Input
              required
              type="number"
              min="-90"
              max="90"
              step="0.00001"
              value={lat}
              onChange={(event) => {
                setLat(Number(event.target.value));
                setLocationSource("manual-coordinate");
              }}
            />
          </label>
          <label className="space-y-1 text-xs font-semibold">
            <span>Longitude</span>
            <Input
              required
              type="number"
              min="-180"
              max="180"
              step="0.00001"
              value={lon}
              onChange={(event) => {
                setLon(Number(event.target.value));
                setLocationSource("manual-coordinate");
              }}
            />
          </label>
        </div>

        <FieldMap
          fields={fields}
          onPick={(nextLat, nextLon) => {
            setLat(nextLat);
            setLon(nextLon);
            setLocationSource("map-pinned");
          }}
          pickLocation={[Number(lat), Number(lon)]}
          pickMode
          height="240px"
        />

        <div className="space-y-2 rounded-2xl border border-border/60 bg-background/50 p-3.5">
          <div className="flex items-center justify-between">
            <strong className="text-xs font-bold">Field zones</strong>
            <small className="text-[11px] text-muted-foreground">Organize growing areas within this field.</small>
          </div>
          <div className="flex gap-2">
            <Input
              value={zoneName}
              onChange={(event) => setZoneName(event.target.value)}
              placeholder="New zone name"
              aria-label="New zone name"
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (!zoneName.trim()) return;
                setZones((current) => [...current, { id: `zone-${Date.now()}`, name: zoneName.trim(), moisture: null }]);
                setZoneName("");
              }}
            >
              <Plus className="h-3.5 w-3.5" /> Add zone
            </Button>
          </div>
          {zones.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {zones.map((zone) => (
                <span
                  key={zone.id}
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 border border-emerald-500/25 px-3 py-1 text-xs font-semibold"
                >
                  {zone.name}
                  <button
                    type="button"
                    aria-label={`Remove ${zone.name}`}
                    onClick={() => setZones((current) => current.filter((item) => item.id !== zone.id))}
                    className="text-muted-foreground hover:text-destructive cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300" role="alert">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : field ? "Save changes" : "Add field"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
