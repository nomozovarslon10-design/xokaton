import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bot,
  Check,
  ChevronDown,
  CloudRain,
  CloudSun,
  Cpu,
  Droplets,
  Gauge,
  Layers3,
  Lock,
  MapPinned,
  Menu,
  Radio,
  ShieldCheck,
  Sparkles,
  Sprout,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { usePreferences, type Language } from "@/preferences";
import { BrandLockup, LanguagePill, ThemeSwitchPill } from "@/components/ThemeControls";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

type CropPresetId = "cotton" | "wheat" | "orchard";

const cropPresets: Record<
  CropPresetId,
  {
    name: Record<Language, string>;
    area: number;
    moisture: number;
    temp: number;
    rain3d: number;
    rootMm: number;
    soilFactor: number;
    curve: { day: string; moisture: number; target: number }[];
  }
> = {
  cotton: {
    name: { en: "Cotton · South Sector", uz: "Paxta · Janubiy sektor", ru: "Хлопок · Южный сектор" },
    area: 15,
    moisture: 46,
    temp: 26,
    rain3d: 2.4,
    rootMm: 430,
    soilFactor: 1,
    curve: [
      { day: "Mon", moisture: 58, target: 65 },
      { day: "Tue", moisture: 56, target: 65 },
      { day: "Wed", moisture: 54, target: 65 },
      { day: "Thu", moisture: 51, target: 65 },
      { day: "Fri", moisture: 49, target: 65 },
      { day: "Sat", moisture: 47, target: 65 },
      { day: "Sun", moisture: 46, target: 65 },
    ],
  },
  wheat: {
    name: { en: "Winter Wheat · North Plot", uz: "Kuzgi bug‘doy · Shimoliy maydon", ru: "Озимая пшеница · Север" },
    area: 24,
    moisture: 54,
    temp: 19,
    rain3d: 11.2,
    rootMm: 360,
    soilFactor: 1.12,
    curve: [
      { day: "Mon", moisture: 48, target: 65 },
      { day: "Tue", moisture: 49, target: 65 },
      { day: "Wed", moisture: 51, target: 65 },
      { day: "Thu", moisture: 50, target: 65 },
      { day: "Fri", moisture: 52, target: 65 },
      { day: "Sat", moisture: 53, target: 65 },
      { day: "Sun", moisture: 54, target: 65 },
    ],
  },
  orchard: {
    name: { en: "Apple Orchard · Terrace B", uz: "Olma bog‘i · B-terrasa", ru: "Яблоневый сад · Терраса B" },
    area: 12,
    moisture: 51,
    temp: 22,
    rain3d: 6.5,
    rootMm: 550,
    soilFactor: 0.88,
    curve: [
      { day: "Mon", moisture: 57, target: 65 },
      { day: "Tue", moisture: 56, target: 65 },
      { day: "Wed", moisture: 55, target: 65 },
      { day: "Thu", moisture: 54, target: 65 },
      { day: "Fri", moisture: 53, target: 65 },
      { day: "Sat", moisture: 52, target: 65 },
      { day: "Sun", moisture: 51, target: 65 },
    ],
  },
};

type LandingCopy = {
  nav: { architecture: string; workbench: string; economics: string; pricing: string; faq: string };
  signIn: string;
  launch: string;
  kicker: string;
  heroTitleA: string;
  heroTitleB: string;
  heroSub: string;
  ctaPrimary: string;
  ctaSecondary: string;
  trustBadges: string[];
  workbenchEyebrow: string;
  workbenchTitle: string;
  workbenchSub: string;
  roiEyebrow: string;
  roiTitle: string;
  roiSub: string;
  pricingEyebrow: string;
  pricingTitle: string;
  pricingSub: string;
  monthly: string;
  annual: string;
  faqEyebrow: string;
  faqTitle: string;
};

const copy: Record<Language, LandingCopy> = {
  en: {
    nav: { architecture: "Architecture", workbench: "Live Console", economics: "ROI Calculator", pricing: "Plans", faq: "FAQ" },
    signIn: "Sign in",
    launch: "Launch Workspace",
    kicker: "PRECISION AGRI-INTELLIGENCE PLATFORM",
    heroTitleA: "Every drop measured.",
    heroTitleB: "Every field orchestrated.",
    heroSub:
      "AgroNova AI unifies GIS field mapping, Open-Meteo 7-day soil & rain modeling, CSV/IoT telemetry, an AI Agronomist copilot, and multi-tenant Super Admin RBAC governance in one LiquidGlass command suite.",
    ctaPrimary: "Start Free Workspace",
    ctaSecondary: "Explore Interactive Console",
    trustBadges: ["Open-Meteo 7-Day Grid", "Supabase RLS + RBAC", "Root-Zone Water Math", "Multi-Tenant Super Admin"],
    workbenchEyebrow: "PRODUCT ARCHITECTURE",
    workbenchTitle: "Four integrated engines inside one calm workspace.",
    workbenchSub: "Built for both daily farm operators and platform-wide Super Admins overseeing dozens of agricultural tenants.",
    roiEyebrow: "ECONOMIC IMPACT SIMULATOR",
    roiTitle: "Calculate seasonal water & budget savings before deploying.",
    roiSub: "Adjust your cultivated area and crop profile to estimate how forecast-offset irrigation reduces unnecessary pumping.",
    pricingEyebrow: "TRANSPARENT SAAS TIERS",
    pricingTitle: "Built to scale from a single plot to regional agri-holdings.",
    pricingSub: "Start with manual CSV & weather intelligence, upgrade when you connect AI copilots, IoT fleets, and RBAC teams.",
    monthly: "Monthly",
    annual: "Annual (Save 20%)",
    faqEyebrow: "ARCHITECTURE TRANSPARENCY",
    faqTitle: "Clear engineering answers before you onboard.",
  },
  uz: {
    nav: { architecture: "Arxitektura", workbench: "Jonli konsol", economics: "Foyda kalkulyatori", pricing: "Tariflar", faq: "Savollar" },
    signIn: "Kirish",
    launch: "Kabinetga kirish",
    kicker: "ANIQ AGRO-INTELLEKT PLATFORMASI",
    heroTitleA: "Har tomchi nazoratda.",
    heroTitleB: "Har dala bir tizimda.",
    heroSub:
      "AgroNova AI — GIS dala xaritalari, Open-Meteo 7 kunlik ob-havo va tuproq modeli, CSV/IoT telemetriya, AI Agronom maslahatchisi hamda RBAC himoyalangan Super Admin boshqaruvini bitta LiquidGlass platformada birlashtiradi.",
    ctaPrimary: "Bepul ish maydoni ochish",
    ctaSecondary: "Interaktiv konsolni ko‘rish",
    trustBadges: ["Open-Meteo 7 kunlik prognoz", "Supabase RLS + RBAC", "Ildiz qatlami suv formulasi", "Super Admin boshqaruvi"],
    workbenchEyebrow: "MAHSULOT ARXITEKTURASI",
    workbenchTitle: "Bitta tizimda to‘rtta kuchli agro-modul.",
    workbenchSub: "Kundalik fermer xo‘jaligi boshqaruvi va o‘nlab xo‘jaliklarni nazorat qiluvchi Super Adminlar uchun yaratilgan.",
    roiEyebrow: "IQTISODIY SAMARADORLIK SIMULYATORI",
    roiTitle: "Joriy etishdan oldin mavsumiy suv va mablag‘ tejamkorligini hisoblang.",
    roiSub: "Ekin maydoni va turini tanlab, yog‘ingarchilik prognozi asosida tejaladigan suv hajmini ko‘ring.",
    pricingEyebrow: "SHAFFOF TARIFLAR",
    pricingTitle: "Bitta daladan yirik agroklasterlargacha moslashadi.",
    pricingSub: "Bepul boshlang, kerak bo‘lganda AI agronom, IoT telemetriya va Super Admin RBAC imkoniyatlarini yoqing.",
    monthly: "Oylik",
    annual: "Yillik (20% chegirma)",
    faqEyebrow: "TEXNOLOGIK SHAFFOFLIK",
    faqTitle: "Ishni boshlashdan oldin aniq javoblar.",
  },
  ru: {
    nav: { architecture: "Архитектура", workbench: "Живая консоль", economics: "Калькулятор ROI", pricing: "Тарифы", faq: "FAQ" },
    signIn: "Войти",
    launch: "Открыть кабинет",
    kicker: "ПЛАТФОРМА ТОЧНОГО ЗЕМЛЕДЕЛИЯ",
    heroTitleA: "Каждая капля учтена.",
    heroTitleB: "Каждое поле под контролем.",
    heroSub:
      "AgroNova AI объединяет GIS-карты полей, 7-дневную модель Open-Meteo, телеметрию CSV/IoT, ИИ-агронома и многопользовательскую консоль Super Admin с RBAC в едином интерфейсе LiquidGlass.",
    ctaPrimary: "Создать рабочую область",
    ctaSecondary: "Интерактивная консоль",
    trustBadges: ["Прогноз Open-Meteo", "Supabase RLS + RBAC", "Расчёт дефицита влаги", "Консоль Super Admin"],
    workbenchEyebrow: "АРХИТЕКТУРА ПРОДУКТА",
    workbenchTitle: "Четыре взаимосвязанных модуля в одной системе.",
    workbenchSub: "Создано для ежедневной работы агрономов и централизованного управления платформой через Super Admin.",
    roiEyebrow: "СИМУЛЯТОР ЭКОНОМИИ",
    roiTitle: "Рассчитайте сезонную экономию воды и бюджета заранее.",
    roiSub: "Выберите площадь и культуру, чтобы оценить снижение затрат при учёте прогноза осадков.",
    pricingEyebrow: "ТАРИФНЫЕ ПЛАНЫ",
    pricingTitle: "Масштабируется от одного участка до агрохолдинга.",
    pricingSub: "Начните бесплатно и подключайте ИИ-агронома, телеметрию и RBAC по мере роста.",
    monthly: "Месячно",
    annual: "Годовая (-20%)",
    faqEyebrow: "ПРОЗРАЧНОСТЬ СИСТЕМЫ",
    faqTitle: "Честные ответы перед началом работы.",
  },
};

export function Landing() {
  const { language, t } = usePreferences();
  const c = copy[language];
  const [menuOpen, setMenuOpen] = useState(false);
  const [presetId, setPresetId] = useState<CropPresetId>("cotton");
  const [simulateRainBoost, setSimulateRainBoost] = useState(false);
  const [hectares, setHectares] = useState(45);
  const [roiCrop, setRoiCrop] = useState<CropPresetId>("cotton");
  const [annualBilling, setAnnualBilling] = useState(false);

  const preset = cropPresets[presetId];
  const effectiveRain = (preset.rain3d + (simulateRainBoost ? 14 : 0)) * 0.7;
  const deficitMm = Math.max(0, ((65 - preset.moisture) / 100) * preset.rootMm * preset.soilFactor);
  const netMm = Math.max(0, deficitMm - effectiveRain);
  const waterM3 = Math.round(netMm * preset.area * 10);
  const valveDecision = netMm > 5 ? "Irrigate" : "Hold · Rain Offset";

  const roiCalc = useMemo(() => {
    const baseAvoidedMm = roiCrop === "cotton" ? 38 : roiCrop === "orchard" ? 44 : 26;
    const savedM3 = Math.round(hectares * baseAvoidedMm * 10);
    const savedUzs = savedM3 * 1200;
    const hoursSaved = Math.round(hectares * 1.8);
    return { savedM3, savedUzs, hoursSaved };
  }, [hectares, roiCrop]);

  const plans = [
    {
      name: language === "uz" ? "Bepul (Free)" : language === "ru" ? "Бесплатный (Free)" : "Free",
      badge: language === "uz" ? "Bepul" : language === "ru" ? "Бесплатно" : "Free Forever",
      price: 0,
      desc:
        language === "uz"
          ? "Kichik xo‘jaliklar uchun xaritalash va jonli ob-havo."
          : language === "ru"
            ? "Карты полей и живой прогноз погоды для малых ферм."
            : "Essential GIS field mapping & live Open-Meteo forecasts for solo growers.",
      features: [
        language === "uz" ? "5 tagacha dala va zonalar" : "Up to 5 fields & custom zones",
        language === "uz" ? "OpenStreetMap GPS pin va qidiruv" : "OpenStreetMap pin & place geocoding",
        language === "uz" ? "7 kunlik ob-havo va tuproq modeli" : "7-day weather & multi-depth soil model",
        language === "uz" ? "CSV o‘lchovlar importi va eksporti" : "CSV observation import & report export",
      ],
      highlight: false,
    },
    {
      name: "Pro",
      badge: language === "uz" ? "Eng ommabop" : language === "ru" ? "Популярный" : "Most Popular",
      price: annualBilling ? 16 : 20,
      desc:
        language === "uz"
          ? "AI agronom, sug‘orish kalkulyatori va tejash analitikasi."
          : language === "ru"
            ? "ИИ-агроном, расчёт полива и аналитика экономии."
            : "Full agronomic decision intelligence, water deficit math, and AI copilot.",
      features: [
        language === "uz" ? "40 tagacha dala va 30 ta qurilma" : "Up to 40 fields & 30 devices",
        language === "uz" ? "AI Agronom chat (kuniga 200 so‘rov)" : "Context-aware AI Agronomist Copilot",
        language === "uz" ? "Sug‘orish avtopilot simulyatsiyasi" : "Weather-linked Irrigation & Autopilot sim",
        language === "uz" ? "Tejalgan suv (m³) va so‘m tahlili" : "Water & financial savings analytics",
      ],
      highlight: true,
    },
    {
      name: "Ultra",
      badge: "RBAC + Full Suite",
      price: annualBilling ? 40 : 50,
      desc:
        language === "uz"
          ? "Agroklasterlar uchun ko‘p tenantli boshqaruv va audit."
          : language === "ru"
            ? "Мультитенантное управление и аудит для холдингов."
            : "Multi-tenant Super Admin governance, fleet telemetry & role enforcement.",
      features: [
        language === "uz" ? "500 tagacha dala va 1,000 qurilma" : "Up to 500 fields & 1,000 device slots",
        language === "uz" ? "Super Admin RBAC boshqaruv konsoli" : "Super Admin RBAC & tenant governance",
        language === "uz" ? "Global audit jurnali va kvota boshqaruvi" : "Immutable audit logs & feature flags",
        language === "uz" ? "MQTT/Telegram integratsiyasiga tayyor API" : "IoT MQTT & Telegram alert architecture",
      ],
      highlight: false,
    },
  ];

  const faqs = [
    {
      q:
        language === "uz"
          ? "Sensor ma’lumotlari jonlimi yoki CSV orqali kiritiladimi?"
          : "Are sensor readings live hardware streams or user-imported?",
      a:
        language === "uz"
          ? "Platforma shaffof ishlaydi: ulangan fizik datchiklar bo‘lmaganda CSV orqali haqiqiy o‘lchovlarni import qilasiz, ob-havo va tuproq modeli esa Open-Meteo orqali jonli olinadi. Har bir manba (CSV / Simulated / Open-Meteo) alohida belgilanadi."
          : "AgroNova clearly labels every data source. Real measurements are imported via validated CSV batches, regional weather/soil models come live from Open-Meteo, and demo devices are explicitly flagged until an MQTT gateway is configured.",
    },
    {
      q:
        language === "uz"
          ? "RBAC va Super Admin xavfsizligi qanday ishlaydi?"
          : "How is Role-Based Access Control (RBAC) enforced?",
      a:
        language === "uz"
          ? "RBAC ham backend (Express middleware va Supabase RLS), ham frontend yo‘nalish qo‘riqchilarida tekshiriladi. Oddiy foydalanuvchi /api/admin/* endpointlariga murojaat qilsa server 403 Forbidden qaytaradi."
          : "Permissions are verified server-side via JWT/role resolution and Supabase Row-Level Security. Standard user accounts receive 403 Forbidden on /api/admin/* endpoints and see a restricted guard in the UI.",
    },
    {
      q:
        language === "uz"
          ? "Sug‘orish buyrug‘i jismoniy klapanni ochadimi?"
          : "Does irrigation control actuate physical valves automatically?",
      a:
        language === "uz"
          ? "Xavfsizlik uchun tasdiqlangan sug‘orish niyati (intent) tarixga yoziladi. Haqiqiy klapanni ochish uchun MQTT/PLC qurilma shlyuzi ulangan bo‘lishi kerak."
          : "Confirmed irrigation commands safely record an auditable control intent without activating unconfigured physical valves, protecting crops until verified valve hardware is integrated.",
    },
    {
      q:
        language === "uz"
          ? "AI Agronom qanday ishlaydi?"
          : "How does the AI Agronomist generate recommendations?",
      a:
        language === "uz"
          ? "AI Agronom tanlangan dalaning ekin turi, tuproq holati, CSV namligi va Open-Meteo prognozini serverdagi OPENAI_API_KEY orqali tahlil qilib, amaliy tavsiya beradi."
          : "It sends structured field context (crop, soil type, imported observations, and live forecast) through a server-only AI endpoint so API keys never touch the browser.",
    },
  ];

  return (
    <div className="ambient-canvas min-h-screen text-foreground relative overflow-x-hidden">
      {/* Ambient floating liquid orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="animate-float-slow absolute -top-24 -left-24 h-96 w-96 rounded-full bg-emerald-400/20 dark:bg-emerald-500/15 blur-3xl" />
        <div className="animate-float-slow absolute top-1/3 -right-24 h-[28rem] w-[28rem] rounded-full bg-lime-300/25 dark:bg-teal-500/12 blur-3xl" style={{ animationDelay: "3s" }} />
        <div className="animate-float-slow absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-sky-300/20 dark:bg-sky-600/10 blur-3xl" style={{ animationDelay: "6s" }} />
      </div>

      {/* Floating LiquidGlass Capsule Header */}
      <header className="sticky top-3 z-40 mx-auto max-w-7xl px-3 sm:px-6">
        <div className="liquid-glass rounded-full px-4 py-2.5 flex items-center justify-between gap-3">
          <BrandLockup to="/" />

          <nav className="hidden lg:flex items-center gap-6 text-xs font-semibold text-muted-foreground">
            <a href="#workbench" className="hover:text-foreground transition-colors">{c.nav.workbench}</a>
            <a href="#economics" className="hover:text-foreground transition-colors">{c.nav.economics}</a>
            <a href="#pricing" className="hover:text-foreground transition-colors">{c.nav.pricing}</a>
            <a href="#faq" className="hover:text-foreground transition-colors">{c.nav.faq}</a>
          </nav>

          <div className="flex items-center gap-2">
            <LanguagePill className="hidden sm:inline-flex" />
            <ThemeSwitchPill />
            <div className="hidden md:flex items-center gap-2 ml-1">
              <Button variant="ghost" size="sm" asChild>
                <Link to="/login">{c.signIn}</Link>
              </Button>
              <Button size="sm" asChild>
                <Link to="/login">
                  {c.launch} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
            <button
              type="button"
              aria-label="Toggle menu"
              className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-muted cursor-pointer"
              onClick={() => setMenuOpen((v) => !v)}
            >
              {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="liquid-glass-strong mt-2 rounded-3xl p-4 flex flex-col gap-3 lg:hidden">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-border">
              <LanguagePill />
              <span className="text-xs text-muted-foreground font-medium">AgroNova AI</span>
            </div>
            <a href="#workbench" onClick={() => setMenuOpen(false)} className="text-sm font-semibold py-1">{c.nav.workbench}</a>
            <a href="#economics" onClick={() => setMenuOpen(false)} className="text-sm font-semibold py-1">{c.nav.economics}</a>
            <a href="#pricing" onClick={() => setMenuOpen(false)} className="text-sm font-semibold py-1">{c.nav.pricing}</a>
            <a href="#faq" onClick={() => setMenuOpen(false)} className="text-sm font-semibold py-1">{c.nav.faq}</a>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <Button variant="outline" asChild><Link to="/login">{c.signIn}</Link></Button>
              <Button asChild><Link to="/login">{c.launch}</Link></Button>
            </div>
          </div>
        )}
      </header>

      <main className="relative z-10">
        {/* Asymmetric Split-Horizon Hero */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 pt-10 pb-14 lg:pt-16 lg:pb-20">
          <div className="grid gap-10 lg:grid-cols-12 items-center">
            <div className="lg:col-span-6 min-w-0 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full liquid-glass-subtle px-3.5 py-1.5 text-[11px] font-bold tracking-[0.14em] uppercase text-emerald-700 dark:text-emerald-300">
                <Sparkles className="h-3.5 w-3.5" />
                <span>{c.kicker}</span>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl xl:text-6xl font-extrabold tracking-tight leading-[1.06] text-foreground">
                {c.heroTitleA}
                <br />
                <span className="font-serif italic font-normal text-emerald-700 dark:text-emerald-300 text-[1.06em]">
                  {c.heroTitleB}
                </span>
              </h1>

              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-xl">
                {c.heroSub}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button size="lg" asChild>
                  <Link to="/login">
                    {c.ctaPrimary} <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button size="lg" variant="glass" asChild>
                  <a href="#workbench">
                    <Gauge className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    {c.ctaSecondary}
                  </a>
                </Button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-4">
                {c.trustBadges.map((badge) => (
                  <div
                    key={badge}
                    className="liquid-glass-subtle rounded-xl px-3.5 py-2.5 text-xs font-semibold text-foreground/90 flex items-center gap-2"
                  >
                    <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>{badge}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Interactive LiquidGlass Field Telemetry Stage */}
            <div className="lg:col-span-6 min-w-0">
              <div className="liquid-glass rounded-[2rem] p-4 sm:p-6 shadow-2xl space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      Interactive Telemetry Preview
                    </span>
                  </div>
                  <div className="flex items-center gap-1 rounded-full bg-muted/70 p-1">
                    {(["cotton", "wheat", "orchard"] as CropPresetId[]).map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setPresetId(id)}
                        className={cn(
                          "rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer capitalize",
                          presetId === id
                            ? "bg-white dark:bg-emerald-900 text-foreground shadow-xs"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {id}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Inner glass field summary */}
                <div className="rounded-2xl border border-border/60 bg-white/55 dark:bg-emerald-950/45 p-4 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
                        {preset.area} ha · Root depth {preset.rootMm} mm
                      </div>
                      <h3 className="font-display text-lg font-extrabold text-foreground mt-0.5">
                        {preset.name[language]}
                      </h3>
                    </div>
                    <Badge variant={netMm > 5 ? "amber" : "default"}>{valveDecision}</Badge>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="rounded-xl bg-background/70 p-3 border border-border/50">
                      <span className="text-[10px] font-bold uppercase text-muted-foreground">Moisture</span>
                      <div className="font-display text-xl font-extrabold mt-0.5">{preset.moisture}%</div>
                      <div className="mt-1.5 h-1.5 rounded-full bg-muted overflow-hidden">
                        <div className="h-full rounded-full bg-emerald-600" style={{ width: `${preset.moisture}%` }} />
                      </div>
                    </div>
                    <div className="rounded-xl bg-background/70 p-3 border border-border/50">
                      <span className="text-[10px] font-bold uppercase text-muted-foreground">Eff. Rain (3d)</span>
                      <div className="font-display text-xl font-extrabold mt-0.5 text-sky-700 dark:text-sky-300">
                        {effectiveRain.toFixed(1)}
                        <span className="text-xs font-semibold ml-0.5">mm</span>
                      </div>
                      <span className="text-[10px] text-muted-foreground">70% Open-Meteo</span>
                    </div>
                    <div className="rounded-xl bg-background/70 p-3 border border-border/50">
                      <span className="text-[10px] font-bold uppercase text-muted-foreground">Net Water Need</span>
                      <div className="font-display text-xl font-extrabold mt-0.5 text-amber-700 dark:text-amber-300">
                        {waterM3.toLocaleString()}
                        <span className="text-xs font-semibold ml-0.5">m³</span>
                      </div>
                      <span className="text-[10px] text-muted-foreground">{Math.round(netMm)} mm depth</span>
                    </div>
                  </div>

                  <div className="w-full min-w-0 h-[136px]">
                    <ResponsiveContainer width="100%" height={132} debounce={50}>
                      <AreaChart data={preset.curve} margin={{ top: 8, right: 12, left: 12, bottom: 0 }}>
                        <defs>
                          <linearGradient id="heroMoisture" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#1f6b47" stopOpacity={0.34} />
                            <stop offset="100%" stopColor="#1f6b47" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <XAxis
                          dataKey="day"
                          axisLine={false}
                          tickLine={false}
                          interval={0}
                          padding={{ left: 6, right: 6 }}
                          tick={{ fontSize: 10, fill: "#74867a" }}
                        />
                        <Tooltip
                          formatter={(value) => [`${value}%`, "Moisture"]}
                          contentStyle={{
                            borderRadius: 12,
                            border: "1px solid rgba(31,107,71,0.2)",
                            fontSize: 12,
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="moisture"
                          stroke="#1f6b47"
                          strokeWidth={2.5}
                          fill="url(#heroMoisture)"
                          isAnimationActive={false}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border/60">
                    <span className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                      <CloudSun className="h-3.5 w-3.5 text-amber-500" />
                      {preset.temp}°C · {simulateRainBoost ? "Forecast rain spike simulated (+14mm)" : "Live formula preview"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSimulateRainBoost((v) => !v)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold transition-all cursor-pointer",
                        simulateRainBoost
                          ? "bg-sky-500 text-white shadow-sm"
                          : "bg-sky-500/12 text-sky-700 dark:text-sky-300 hover:bg-sky-500/20",
                      )}
                    >
                      <CloudRain className="h-3.5 w-3.5" />
                      {simulateRainBoost ? "Reset Rain" : "Simulate Rain (+14mm)"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Product Architecture Workbench */}
        <section id="workbench" className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div className="space-y-2 max-w-2xl">
              <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-400">
                {c.workbenchEyebrow}
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight">{c.workbenchTitle}</h2>
            </div>
            <p className="text-sm text-muted-foreground max-w-md">{c.workbenchSub}</p>
          </div>

          <Tabs defaultValue="gis" className="w-full">
            <TabsList className="w-full flex flex-wrap justify-start gap-1 h-auto p-1.5 mb-6">
              <TabsTrigger value="gis" className="gap-1.5">
                <MapPinned className="h-3.5 w-3.5" /> 01 · GIS Field Twin
              </TabsTrigger>
              <TabsTrigger value="irrigation" className="gap-1.5">
                <Droplets className="h-3.5 w-3.5" /> 02 · Irrigation Engine
              </TabsTrigger>
              <TabsTrigger value="agronomist" className="gap-1.5">
                <Bot className="h-3.5 w-3.5" /> 03 · AI Agronomist
              </TabsTrigger>
              <TabsTrigger value="admin" className="gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5" /> 04 · Super Admin RBAC
              </TabsTrigger>
            </TabsList>

            <TabsContent value="gis">
              <div className="liquid-glass rounded-3xl p-6 grid md:grid-cols-12 gap-6 items-center">
                <div className="md:col-span-5 space-y-3">
                  <Badge variant="default">OpenStreetMap + Zone Modeling</Badge>
                  <h3 className="font-display text-2xl font-bold">Pin exact parcels & manage multi-zone soil profiles</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Geocode districts in seconds, drop precision GPS pins on OpenStreetMap, assign crop stages and soil types, and import verified CSV moisture logs per field.
                  </p>
                  <ul className="space-y-2 text-xs font-medium text-foreground/85 pt-1">
                    <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600" /> Village-to-parcel coordinate refinement</li>
                    <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600" /> Provenance badges (CSV measured vs simulated)</li>
                    <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600" /> Zone-level moisture tracking</li>
                  </ul>
                </div>
                <div className="md:col-span-7 grid sm:grid-cols-2 gap-3">
                  {[
                    { name: "Janubiy dala", crop: "Cotton · 15 ha", soil: "Bo‘z tuproq", moisture: "52% CSV" },
                    { name: "Shimoliy bog‘", crop: "Winter wheat · 8 ha", soil: "Sandy loam", moisture: "48% CSV" },
                    { name: "East Terrace", crop: "Apple · 12 ha", soil: "Clay loam", moisture: "61% CSV" },
                    { name: "Valley Pivot 04", crop: "Maize · 22 ha", soil: "Loam", moisture: "57% Grid" },
                  ].map((item) => (
                    <div key={item.name} className="rounded-2xl border border-border/60 bg-white/60 dark:bg-emerald-950/45 p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-display font-bold text-sm">{item.name}</span>
                        <Badge variant="blue">{item.moisture}</Badge>
                      </div>
                      <div className="text-xs text-muted-foreground">{item.crop}</div>
                      <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">{item.soil}</div>
                    </div>
                  ))}
                </div>
              </div>
            </TabsContent>

            <TabsContent value="irrigation">
              <div className="liquid-glass rounded-3xl p-6 grid md:grid-cols-12 gap-6 items-center">
                <div className="md:col-span-5 space-y-3">
                  <Badge variant="blue">Transparent Agronomic Math</Badge>
                  <h3 className="font-display text-2xl font-bold">Zero black-box guessing in water scheduling</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Every cubic meter is calculated transparently from root depth, soil retention factor, measured soil deficit, and 70% effective 3-day rainfall from Open-Meteo.
                  </p>
                  <div className="rounded-xl bg-background/70 border border-border p-3 font-mono text-xs text-foreground">
                    netMm = max(0, (65% - moisture) × rootDepth × soilFactor - 0.7 × rain3d)
                  </div>
                </div>
                <div className="md:col-span-7 grid sm:grid-cols-3 gap-3">
                  <div className="rounded-2xl border border-border/60 bg-white/60 dark:bg-emerald-950/45 p-4">
                    <Droplets className="h-5 w-5 text-sky-600 mb-2" />
                    <div className="text-xs text-muted-foreground">Soil Deficit</div>
                    <div className="font-display text-2xl font-extrabold mt-1">36.4 mm</div>
                  </div>
                  <div className="rounded-2xl border border-border/60 bg-white/60 dark:bg-emerald-950/45 p-4">
                    <CloudRain className="h-5 w-5 text-emerald-600 mb-2" />
                    <div className="text-xs text-muted-foreground">Effective Rain</div>
                    <div className="font-display text-2xl font-extrabold mt-1">-11.2 mm</div>
                  </div>
                  <div className="rounded-2xl border border-border/60 bg-white/60 dark:bg-emerald-950/45 p-4">
                    <TrendingUp className="h-5 w-5 text-amber-600 mb-2" />
                    <div className="text-xs text-muted-foreground">Water Avoided</div>
                    <div className="font-display text-2xl font-extrabold mt-1">1,680 m³</div>
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="agronomist">
              <div className="liquid-glass rounded-3xl p-6 grid md:grid-cols-12 gap-6 items-center">
                <div className="md:col-span-5 space-y-3">
                  <Badge variant="demo">Field-Context AI Copilot</Badge>
                  <h3 className="font-display text-2xl font-bold">Ask questions grounded in your actual field state</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Instead of generic chatbot replies, AgroNova feeds your selected field’s crop stage, soil profile, CSV observations, and weather forecast through a server-protected AI endpoint.
                  </p>
                </div>
                <div className="md:col-span-7 rounded-2xl border border-border/60 bg-white/65 dark:bg-emerald-950/50 p-4 space-y-3">
                  <div className="flex justify-end">
                    <div className="rounded-2xl rounded-br-sm bg-primary text-primary-foreground px-4 py-2 text-xs max-w-xs">
                      Should I irrigate Janubiy dala today before the weekend wind?
                    </div>
                  </div>
                  <div className="flex gap-2.5 items-start">
                    <div className="h-7 w-7 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                      <Bot className="h-4 w-4" />
                    </div>
                    <div className="rounded-2xl rounded-tl-sm bg-background/80 border border-border px-4 py-2.5 text-xs leading-relaxed">
                      Cotton in vegetative stage at 52% moisture has a modest deficit (~55.9 mm before rain). With 2.4 mm forecast rain, schedule a targeted morning cycle to minimize wind evaporation loss.
                    </div>
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="admin">
              <div className="liquid-glass rounded-3xl p-6 grid md:grid-cols-12 gap-6 items-center">
                <div className="md:col-span-5 space-y-3">
                  <Badge variant="amber">RBAC + Multi-Tenant Governance</Badge>
                  <h3 className="font-display text-2xl font-bold">Full Super Admin Cabinet with strict server RBAC</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Manage farm tenants, promote or suspend roles, adjust tier quotas and global feature flags, inspect global IoT fleets, and audit every platform mutation in real time.
                  </p>
                </div>
                <div className="md:col-span-7 grid sm:grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-border/60 bg-white/60 dark:bg-emerald-950/45 p-4 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                      <Users className="h-4 w-4 text-emerald-600" /> Tenant & Role Directory
                    </div>
                    <p className="text-xs text-muted-foreground">Assign User vs Super Admin roles, switch Free / Pro / Enterprise plans, suspend risky accounts.</p>
                  </div>
                  <div className="rounded-2xl border border-border/60 bg-white/60 dark:bg-emerald-950/45 p-4 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                      <Lock className="h-4 w-4 text-amber-600" /> Audit Logs & Feature Flags
                    </div>
                    <p className="text-xs text-muted-foreground">Every field edit, CSV batch, and role change is logged with actor, role, severity, and timestamp.</p>
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </section>

        {/* Economic Impact / ROI Simulator */}
        <section id="economics" className="mx-auto max-w-7xl px-4 sm:px-6 py-14">
          <div className="liquid-glass rounded-[2rem] p-6 sm:p-10 grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-4">
              <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-400">
                {c.roiEyebrow}
              </div>
              <h2 className="font-display text-3xl font-extrabold tracking-tight">{c.roiTitle}</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">{c.roiSub}</p>

              <div className="space-y-4 pt-2">
                <div>
                  <div className="flex justify-between text-xs font-bold mb-2">
                    <span>{t("Cultivated area")}</span>
                    <span className="text-emerald-700 dark:text-emerald-300">{hectares} ha</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={300}
                    step={5}
                    value={hectares}
                    onChange={(e) => setHectares(Number(e.target.value))}
                    className="w-full accent-emerald-600 cursor-pointer"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  {(["cotton", "wheat", "orchard"] as CropPresetId[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setRoiCrop(id)}
                      className={cn(
                        "rounded-xl px-3.5 py-2 text-xs font-bold border transition-all cursor-pointer capitalize",
                        roiCrop === id
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-white/60 dark:bg-emerald-950/40 border-border text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {id}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 grid sm:grid-cols-3 gap-3.5">
              <div className="rounded-2xl border border-border/60 bg-white/70 dark:bg-emerald-950/55 p-5 flex flex-col justify-between gap-3">
                <Droplets className="h-5 w-5 text-sky-600" />
                <div>
                  <div className="text-[11px] font-semibold text-muted-foreground">Est. Water Avoided</div>
                  <div className="font-display text-2xl font-extrabold mt-1">{roiCalc.savedM3.toLocaleString()} m³</div>
                </div>
              </div>
              <div className="rounded-2xl border border-border/60 bg-white/70 dark:bg-emerald-950/55 p-5 flex flex-col justify-between gap-3">
                <TrendingUp className="h-5 w-5 text-emerald-600" />
                <div>
                  <div className="text-[11px] font-semibold text-muted-foreground">Est. Budget Saved</div>
                  <div className="font-display text-2xl font-extrabold mt-1">
                    {(roiCalc.savedUzs / 1_000_000).toFixed(1)}M <span className="text-xs font-semibold">UZS</span>
                  </div>
                </div>
              </div>
              <div className="rounded-2xl border border-border/60 bg-white/70 dark:bg-emerald-950/55 p-5 flex flex-col justify-between gap-3">
                <Cpu className="h-5 w-5 text-amber-600" />
                <div>
                  <div className="text-[11px] font-semibold text-muted-foreground">Planning Time Saved</div>
                  <div className="font-display text-2xl font-extrabold mt-1">{roiCalc.hoursSaved} hrs</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Connected Pipeline Steps */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 py-12">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { step: "01", icon: Layers3, title: "Map Fields & Zones", desc: "Register coordinates, soil types, planting dates & crop stages." },
              { step: "02", icon: Radio, title: "Connect Data & Weather", desc: "Import verified CSV observations and stream 7-day Open-Meteo models." },
              { step: "03", icon: Bot, title: "Decide with AI & Math", desc: "Review root-zone deficits, rainfall offsets, and AI Agronomist advice." },
              { step: "04", icon: ShieldCheck, title: "Govern with RBAC", desc: "Isolate tenant farms with RLS and oversee operations in Super Admin." },
            ].map(({ step, icon: Icon, title, desc }) => (
              <div key={step} className="liquid-glass liquid-glass-hover rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="font-display text-xs font-extrabold text-muted-foreground">{step}</span>
                </div>
                <h3 className="font-display text-base font-bold">{title}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Commercial SaaS Pricing */}
        <section id="pricing" className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div className="space-y-2 max-w-2xl">
              <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-400">
                {c.pricingEyebrow}
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight">{c.pricingTitle}</h2>
              <p className="text-sm text-muted-foreground">{c.pricingSub}</p>
            </div>
            <div className="liquid-glass-subtle inline-flex items-center rounded-full p-1 gap-1 self-start">
              <button
                type="button"
                onClick={() => setAnnualBilling(false)}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer",
                  !annualBilling ? "bg-white dark:bg-emerald-900 text-foreground shadow-xs" : "text-muted-foreground",
                )}
              >
                {c.monthly}
              </button>
              <button
                type="button"
                onClick={() => setAnnualBilling(true)}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer",
                  annualBilling ? "bg-primary text-primary-foreground shadow-xs" : "text-muted-foreground",
                )}
              >
                {c.annual}
              </button>
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {plans.map((plan) => (
              <div
                key={plan.name}
                className={cn(
                  "liquid-glass liquid-glass-hover rounded-3xl p-6 flex flex-col justify-between gap-6",
                  plan.highlight && "ring-2 ring-emerald-500/60 shadow-[0_20px_50px_-12px_rgba(31,107,71,0.3)]",
                )}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-extrabold">{plan.name}</h3>
                    <Badge variant={plan.highlight ? "default" : "neutral"}>{plan.badge}</Badge>
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="font-display text-4xl font-extrabold">${plan.price}</span>
                    <span className="text-xs text-muted-foreground">/ month</span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">{plan.desc}</p>
                  <ul className="space-y-2.5 pt-2 border-t border-border/60">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2 text-xs text-foreground/90">
                        <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Button variant={plan.highlight ? "default" : "outline"} className="w-full" asChild>
                  <Link to="/login">
                    {plan.price === 0 ? c.ctaPrimary : "Start Workspace"} <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            ))}
          </div>
        </section>

        {/* Architecture Transparency FAQ */}
        <section id="faq" className="mx-auto max-w-5xl px-4 sm:px-6 py-16">
          <div className="text-center space-y-2 mb-10">
            <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-400">
              {c.faqEyebrow}
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight">{c.faqTitle}</h2>
          </div>

          <div className="space-y-3">
            {faqs.map((item) => (
              <details key={item.q} className="liquid-glass rounded-2xl p-5 group">
                <summary className="flex items-center justify-between gap-3 cursor-pointer list-none font-display text-sm sm:text-base font-bold text-foreground">
                  <span>{item.q}</span>
                  <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180 shrink-0" />
                </summary>
                <p className="mt-3 text-xs sm:text-sm text-muted-foreground leading-relaxed">{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Closing Conversion Banner */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 pb-20">
          <div className="liquid-glass rounded-[2rem] p-8 sm:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-400">
                <Sprout className="h-4 w-4" /> AgroNova AI
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
                Ready to see your fields and team governance in one place?
              </h2>
              <p className="text-sm text-muted-foreground">
                Sign in with your Supabase workspace or launch the instant local demo in either Farm Manager or Super Admin role.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Button size="lg" asChild>
                <Link to="/login">
                  {c.launch} <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border/60 py-8 px-4 sm:px-6">
        <div className="mx-auto max-w-7xl flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <BrandLockup to="/" />
          <p>Smart Fields. Better Decisions. Sustainable Agriculture.</p>
          <span>© 2026 AgroNova AI · Built with LiquidGlass & RBAC</span>
        </div>
      </footer>
    </div>
  );
}
