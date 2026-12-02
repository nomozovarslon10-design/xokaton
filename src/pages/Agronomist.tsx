import { useEffect, useRef, useState } from "react";
import { ArrowUp, Bot, Camera, Check, CircleHelp, Droplets, LoaderCircle, MessageCircle, ShieldAlert, Sparkles, Sprout, UserRound } from "lucide-react";
import { api } from "../api";
import { useFarmData } from "../components/DataStore";
import { Card, DemoNotice, PageTitle, StatusPill } from "../components/Shared";
import { useToast } from "../components/Toast";
import { fetchWeather } from "../weather";
import { usePreferences } from "../preferences";
import type { WeatherSnapshot } from "../types";
import { Input, SelectInput } from "../components/ui/input";
import { Button } from "../components/ui/button";
import { cn } from "@/lib/utils";

type Message = { id: string; role: "user" | "assistant"; text: string; mode?: "provider" };
type LeafPhoto = { file: File; previewUrl: string };
const initialMessage: Message = {
  id: "welcome",
  role: "assistant",
  text: "Hello. I can help you think through irrigation timing, soil moisture and crop-stage questions. Select a field to add its available context.",
};
const quickPrompts = ["Should I irrigate this field today?", "What does this soil moisture reading mean?", "How should rain change my plan?"];

export function Agronomist() {
  const { t } = usePreferences();
  const { fields, devices, aiMode } = useFarmData();
  const [fieldId, setFieldId] = useState(fields[0]?.id || "");
  const field = fields.find((item) => item.id === fieldId) || fields[0];
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [messages, setMessages] = useState<Message[]>([initialMessage]);
  const [question, setQuestion] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [leafPhoto, setLeafPhoto] = useState<LeafPhoto | null>(null);
  const [showDemoTreatment, setShowDemoTreatment] = useState(false);
  const notify = useToast();
  const fieldDevice = devices.find((device) => device.fieldId === field?.id);

  useEffect(() => {
    if (!field) return;
    const controller = new AbortController();
    fetchWeather(field.lat, field.lon, controller.signal).then(setWeather).catch(() => undefined);
    return () => controller.abort();
  }, [field?.id, field?.lat, field?.lon]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  useEffect(
    () => () => {
      if (leafPhoto) URL.revokeObjectURL(leafPhoto.previewUrl);
    },
    [leafPhoto],
  );

  function chooseLeafPhoto(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      notify(t("Choose an image file."), "error");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      notify(t("Image must be 8 MB or smaller."), "error");
      return;
    }
    setShowDemoTreatment(false);
    setLeafPhoto({ file, previewUrl: URL.createObjectURL(file) });
  }

  async function send(text = question) {
    const prompt = text.trim();
    if (!prompt || sending) return;
    if (aiMode !== "provider") {
      notify("AI is unavailable. Configure OPENAI_API_KEY on the server to enable it.", "error");
      return;
    }
    setQuestion("");
    setMessages((items) => [...items, { id: `${Date.now()}-user`, role: "user", text: prompt }]);
    setSending(true);
    try {
      const context = {
        field: field
          ? {
              name: field.name,
              crop: field.crop,
              soil: field.soil,
              growthStage: field.stage,
              moisture: field.moistureSource === "csv" ? field.moisture : null,
              temperature: field.temperatureSource === "csv" ? field.temperature : null,
              moistureSource: field.moistureSource || "none",
              temperatureSource: field.temperatureSource || "none",
            }
          : null,
        sensor: fieldDevice ? { status: fieldDevice.dataMode === "unconfigured" ? "unconfigured" : "simulated", dataMode: fieldDevice.dataMode } : null,
        weather: weather
          ? {
              temperature: weather.current.temperature_2m,
              humidity: weather.current.relative_humidity_2m,
              rainProbability: weather.daily[0]?.precipitation_probability_max,
              expectedRainMm: weather.daily.slice(0, 3).reduce((sum, day) => sum + day.precipitation_sum, 0),
            }
          : null,
      };
      const response = await api.askAssistant({ question: prompt, context });
      setMessages((items) => [...items, { id: `${Date.now()}-assistant`, role: "assistant", text: response.answer, mode: response.mode }]);
    } catch (reason) {
      notify(reason instanceof Error ? reason.message : "The agronomist assistant is unavailable.", "error");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageTitle
        eyebrow="FIELD-SPECIFIC DECISION SUPPORT"
        title="AI agronomist"
        description="Ask practical questions using the selected field’s available context."
      />
      <DemoNotice>
        {aiMode === "provider"
          ? "AI provider configured. Only imported field readings and the selected field’s Open-Meteo forecast are provided as context; sensor hardware is not connected."
          : "AI is unavailable until a server-side OPENAI_API_KEY is configured. No generated or fallback answers are shown."}{" "}
        Recommendations are estimates, not a substitute for a qualified agronomist.
      </DemoNotice>

      <div className="grid gap-4 lg:grid-cols-12 items-start">
        <Card className="lg:col-span-8 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border/60">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <strong className="block text-sm font-bold">AgroNova field assistant</strong>
                <span className="text-[11px] font-semibold text-muted-foreground">
                  {aiMode === "provider" ? "AI PROVIDER ACTIVE" : "API KEY REQUIRED"}
                </span>
              </div>
            </div>
            <StatusPill tone={aiMode === "provider" ? "green" : "neutral"}>
              {aiMode === "provider" ? "Context available" : "Assistant unavailable"}
            </StatusPill>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 rounded-2xl bg-background/60 border border-border/60 p-3">
            <label htmlFor="assistant-field-select" className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              FIELD CONTEXT
            </label>
            <SelectInput
              id="assistant-field-select"
              className="sm:w-56 h-8 text-xs"
              value={field?.id || ""}
              onChange={(event) => setFieldId(event.target.value)}
            >
              <option value="">No field context</option>
              {fields.map((item) => (
                <option value={item.id} key={item.id}>
                  {item.name} · {item.crop}
                </option>
              ))}
            </SelectInput>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground ml-auto">
              {field && (
                <span className="inline-flex items-center gap-1">
                  <Droplets className="h-3.5 w-3.5 text-sky-600" />
                  {field.moistureSource === "csv" && field.moisture !== null ? `${field.moisture}% CSV` : "No moisture reading"}
                </span>
              )}
              {weather && <span>☼ {Math.round(weather.current.temperature_2m)}°C Open-Meteo</span>}
            </div>
          </div>

          <div className="space-y-3 min-h-[320px] max-h-[440px] overflow-y-auto pr-1">
            {messages.map((message) => (
              <div
                key={message.id}
                className={cn("flex gap-2.5 items-start", message.role === "user" && "flex-row-reverse")}
              >
                <div
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-xl shrink-0",
                    message.role === "assistant"
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "bg-primary text-primary-foreground",
                  )}
                >
                  {message.role === "assistant" ? <Bot className="h-4 w-4" /> : <UserRound className="h-4 w-4" />}
                </div>
                <div
                  className={cn(
                    "rounded-2xl px-4 py-3 text-xs leading-relaxed max-w-[85%]",
                    message.role === "assistant"
                      ? "bg-background/80 border border-border/60 text-foreground"
                      : "bg-primary text-primary-foreground",
                  )}
                >
                  <div className="flex items-center gap-2 mb-1 text-[10px] font-bold opacity-75">
                    <span>{message.role === "assistant" ? "AgroNova assistant" : "You"}</span>
                    {message.mode && <span className="uppercase">· AI RESPONSE</span>}
                  </div>
                  <p className="whitespace-pre-wrap">{message.text}</p>
                </div>
              </div>
            ))}
            {sending && (
              <div className="flex gap-2.5 items-center text-xs text-muted-foreground">
                <LoaderCircle className="h-4 w-4 animate-spin text-emerald-600" />
                <span>Thinking with field context…</span>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void send(prompt)}
                disabled={sending || aiMode !== "provider"}
                className="rounded-full border border-border bg-background/60 px-3 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted/70 disabled:opacity-50 cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void send();
            }}
          >
            <Input
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder={aiMode === "provider" ? "Ask about moisture, irrigation or crop stage…" : "Configure OPENAI_API_KEY to enable questions"}
              aria-label="Ask the agronomist assistant"
              disabled={aiMode !== "provider"}
            />
            <Button type="submit" size="icon" aria-label="Send question" disabled={aiMode !== "provider" || !question.trim() || sending}>
              <ArrowUp className="h-4 w-4" />
            </Button>
          </form>

          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <CircleHelp className="h-3.5 w-3.5" /> Estimates only. Confirm high-impact decisions with a qualified agronomist.
          </div>
        </Card>

        <aside className="lg:col-span-4 space-y-4">
          <Card className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-lime-500/18 text-lime-800 dark:text-lime-300">
                <Camera className="h-4 w-4" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="font-display text-sm font-bold">{t("Leaf photo demo")}</h2>
                <p className="text-[11px] text-muted-foreground">{t("Local preview · no image diagnosis")}</p>
              </div>
              <StatusPill tone="demo">{t("Demo")}</StatusPill>
            </div>

            <input
              ref={imageInputRef}
              className="hidden"
              type="file"
              accept="image/*"
              aria-label={t("Choose a leaf photo")}
              onChange={(event) => {
                chooseLeafPhoto(event.target.files?.[0]);
                event.target.value = "";
              }}
            />

            {leafPhoto ? (
              <div className="rounded-xl overflow-hidden border border-border/60 bg-background/60">
                <img src={leafPhoto.previewUrl} alt={t("Uploaded leaf preview")} className="h-36 w-full object-cover" />
                <span className="block px-3 py-1.5 text-[11px] text-muted-foreground truncate">{leafPhoto.file.name}</span>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border p-6 text-center space-y-2 text-xs text-muted-foreground">
                <Camera className="h-5 w-5 mx-auto" />
                <span className="block">{t("Choose a leaf photo to preview it here.")}</span>
              </div>
            )}

            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" className="flex-1" onClick={() => imageInputRef.current?.click()}>
                <Camera className="h-3.5 w-3.5" /> {t(leafPhoto ? "Choose another photo" : "Upload leaf photo")}
              </Button>
              {leafPhoto && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setLeafPhoto(null);
                    setShowDemoTreatment(false);
                  }}
                >
                  {t("Remove")}
                </Button>
              )}
            </div>

            {leafPhoto && (
              <Button type="button" size="sm" className="w-full" onClick={() => setShowDemoTreatment(true)}>
                <Sparkles className="h-3.5 w-3.5" /> {t("Generate demo treatment plan")}
              </Button>
            )}

            {showDemoTreatment && (
              <div className="rounded-xl bg-background/70 border border-border p-3 space-y-2 text-[11px]">
                <strong className="block text-foreground">{t("Example: possible leaf spotting")}</strong>
                <p className="text-muted-foreground">{t("This is a fixed example. The uploaded photo was not analyzed by a vision model.")}</p>
                <ul className="list-disc pl-4 space-y-1 text-muted-foreground">
                  <li>{t("Inspect both sides of several leaves and note whether symptoms are spreading.")}</li>
                  <li>{t("Avoid wetting foliage and keep irrigation directed at the soil.")}</li>
                  <li>{t("Ask a local agronomist to confirm the cause before removing plants or treating the crop.")}</li>
                </ul>
                <div className="flex items-start gap-1.5 text-amber-700 dark:text-amber-300 pt-1">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>{t("No pesticide or dosage is prescribed. If a treatment is confirmed, follow the product label and local crop-safety rules.")}</span>
                </div>
              </div>
            )}

            <p className="text-[11px] text-muted-foreground">{t("The image stays in this browser and is not uploaded. This demo does not diagnose plant disease.")}</p>
          </Card>

          <Card className="space-y-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">FIELD CONTEXT</div>
            <div>
              <h2 className="font-display text-base font-bold">{field?.name || "Select a field"}</h2>
              <p className="text-xs text-muted-foreground">{field ? `${field.crop} · ${field.stage}` : "Choose a field to review its context."}</p>
            </div>
            {field && (
              <div className="space-y-2.5 text-xs pt-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Soil moisture</span>
                  <strong>{field.moistureSource === "csv" && field.moisture !== null ? `${field.moisture}%` : "No reading"}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Soil temperature</span>
                  <strong>{field.temperatureSource === "csv" && field.temperature !== null ? `${field.temperature}°C` : "No reading"}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Soil type</span>
                  <strong>{field.soil}</strong>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400 pt-2 border-t border-border/50">
                  <Check className="h-3.5 w-3.5" />
                  {field.moistureSource === "csv" || field.temperatureSource === "csv" ? "Imported observation" : "No imported field measurement"}
                </div>
              </div>
            )}
          </Card>

          <Card className="space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">GOOD QUESTIONS TO START</div>
            <button
              type="button"
              onClick={() => void send("Should I irrigate this field today?")}
              className="w-full flex items-center justify-between rounded-xl bg-background/60 hover:bg-muted/70 px-3 py-2 text-xs font-medium cursor-pointer"
            >
              <span className="inline-flex items-center gap-2"><Droplets className="h-3.5 w-3.5 text-sky-600" /> Irrigation timing</span>
              <span>→</span>
            </button>
            <button
              type="button"
              onClick={() => void send("How does the crop stage affect water needs?")}
              className="w-full flex items-center justify-between rounded-xl bg-background/60 hover:bg-muted/70 px-3 py-2 text-xs font-medium cursor-pointer"
            >
              <span className="inline-flex items-center gap-2"><Sprout className="h-3.5 w-3.5 text-emerald-600" /> Crop development</span>
              <span>→</span>
            </button>
            <button
              type="button"
              onClick={() => void send("What should I consider about the weather?")}
              className="w-full flex items-center justify-between rounded-xl bg-background/60 hover:bg-muted/70 px-3 py-2 text-xs font-medium cursor-pointer"
            >
              <span className="inline-flex items-center gap-2"><MessageCircle className="h-3.5 w-3.5 text-amber-600" /> Weather decisions</span>
              <span>→</span>
            </button>
          </Card>
        </aside>
      </div>
    </div>
  );
}
