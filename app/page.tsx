"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChessField, ChessGame } from "@/components/chess-field";
import { useReviewChime } from "@/components/use-review-chime";
import { Bell, BellOff } from "lucide-react";
import { MotionConfig, motion } from "framer-motion";
import { buildHighlightedHtml, escapeHtml } from "@/lib/highlight";
import { GuideMascot, type GuideStep } from "@/components/guide-mascot";
import {
  Scale,
  Braces,
  BriefcaseBusiness,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  Loader2,
  ScanText,
  ShieldCheck,
} from "lucide-react";

type Lang = "en" | "uk" | "ru" | "de" | "cs";
type Severity = "High" | "Medium" | "Low";

const LANGS: [Lang, string][] = [["en", "EN"], ["uk", "UA"], ["ru", "RU"], ["de", "DE"], ["cs", "CZ"]];
const HTML_LANG: Record<Lang, string> = { en: "en", uk: "uk", ru: "ru", de: "de", cs: "cs" };

type Translation = {
  badge: string;
  title: string;
  subtitle: string;
  supportedFiles: string;
  aiOutput: string;
  useCase: string;
  analyzeDocument: string;
  dropFile: string;
  dropHint: string;
  selected: string;
  optionalText: string;
  optionalTextPlaceholder: string;
  runReview: string;
  documentView: string;
  extractedText: string;
  riskAssessment: string;
  structuredFindings: string;
  documentType: string;
  issuesDetected: string;
  docLanguage: string;
  observations: string;
  observationsHint: string;
  quickAssessment: string;
  recommendation: string;
  noAnalysis: string;
  medium: string;
  high: string;
  low: string;
  legal: string;
  aiStructured: string;
  fileTypes: string;
  analyzing: string;
  ready: string;
  noPreview: string;
  fileAttached: string;
  extractedTextLabel: string;
  uploadRequired: string;
  unknownError: string;
  httpErrors: Record<number, string>;
  summaryFallback: string;
  citations: string;
  citationsHint: string;
  noRelevantLaw: string;
  retrievalOff: string;
  agentSteps: string;
  disclaimer: string;
  riskProfile: string;
  guideName: string;
  guideClose: string;
  guideShow: string;
  guide: Record<GuideStep, string>;
};

type RiskItem = {
  clause: string;
  reason: string;
  severity: Severity;
  suggestion: string;
  citations?: string[];
};

type Citation = {
  id: string;
  source_title: string;
  section: string;
  paragraph: string | null;
  heading: string | null;
  text: string;
  url: string;
};

type Observation = {
  title: string;
  detail: string;
  severity: Severity;
  quote?: string;
};

type AnalysisResult = {
  summary?: string;
  documentType?: string;
  documentLanguage?: string;
  risks: RiskItem[];
  observations: Observation[];
  citations: Citation[];
  noRelevantLaw?: boolean;
  retrievalAvailable?: boolean;
  extractedText?: string;
  agentSteps: AgentStep[];
};

type AgentStep = { tool: string; input: string; results: number; ms: number };

const translations: Record<Lang, Translation> = {
  en: {
    badge: "LEGAL AI WORKSPACE",
    title: "LegisFlow",
    subtitle:
      "AI Legal Compliance Agent for contracts, HR documents, and policy reviews. Upload a file or paste text, review extracted content, and generate structured legal risk findings.",
    supportedFiles: "SUPPORTED FILES",
    aiOutput: "AI OUTPUT",
    useCase: "USE CASE",
    analyzeDocument: "Analyze document",
    dropFile: "Drop file or click to upload",
    dropHint:
      "Best for contracts, NDAs, HR policies, service agreements, DPAs, and vendor documents.",
    selected: "Selected",
    optionalText: "Text for analysis",
    optionalTextPlaceholder:
      "Paste contract text or add extra context for the legal review...",
    runReview: "Run legal review",
    documentView: "Document view",
    extractedText: "Preview of uploaded or analyzed content.",
    riskAssessment: "AI risk assessment",
    structuredFindings: "Structured findings for legal and business review.",
    documentType: "DOCUMENT TYPE",
    issuesDetected: "ISSUES DETECTED",
    docLanguage: "DOCUMENT LANGUAGE",
    observations: "AI OBSERVATIONS",
    observationsHint:
      "Practical warning signs the AI noticed. They are not legal findings and cite no law: check them yourself.",
    quickAssessment: "QUICK ASSESSMENT",
    recommendation: "RECOMMENDATION",
    noAnalysis:
      "No analysis yet. Upload a file or paste text and run the legal review.",
    medium: "MEDIUM",
    high: "HIGH",
    low: "LOW",
    legal: "Legal, HR, SMB operations",
    aiStructured: "Structured JSON + risk review",
    fileTypes: "PDF, DOCX, TXT",
    analyzing: "Analyzing...",
    ready: "Ready for review",
    noPreview: "No content loaded yet.",
    fileAttached: "File attached",
    extractedTextLabel: "Extracted text",
    uploadRequired: "Please upload a file or paste text first.",
    unknownError: "Something went wrong during analysis.",
    httpErrors: {
      413: "The file is too large or the text is too long.",
      415: "This file type is not supported. Upload PDF, DOCX, TXT or MD.",
      422: "The document could not be read. Try another file or paste the text.",
      429: "Too many checks in a short time. Please try again in a few minutes.",
    },
    summaryFallback:
      "The document was processed, but no summary was returned by the model.",
    citations: "LAW CITED",
    citationsHint: "Sections of the official text that support the findings.",
    noRelevantLaw: "No relevant section was found in the law corpus, so no risks are reported.",
    retrievalOff: "Law search is not connected; findings cannot be cited and are hidden.",
    agentSteps: "Agent research steps",
    disclaimer: "LegisFlow highlights possible risks for review by a qualified person. It does not give legal advice.",
    riskProfile: "RISK PROFILE",
    guideName: "Officer Lex",
    guideClose: "Hide hint",
    guideShow: "Show hint",
    guide: {
      start: "Hi, I’m Lex. Upload a contract or paste the text below. I’ll help you find what to review.",
      run: "Ready when you are. Use the black button to start the review.",
      loading: "Checking the document. My magnifying glass is on duty.",
      high: "Start with the high-risk clauses. Compare each one with the cited source.",
      review: "Read the findings alongside the original wording. Check any sources before deciding.",
      nolaw: "No findings were returned. That doesn’t guarantee the contract is risk-free.",
      error: "The check failed. Read the message below and check the file or text before retrying.",
    },
  },
  uk: {
    badge: "LEGAL AI WORKSPACE",
    title: "LegisFlow",
    subtitle:
      "AI-агент юридичної відповідності для договорів, HR-документів і політик. Завантаж файл або встав текст, переглянь контент і згенеруй структурований звіт по ризиках.",
    supportedFiles: "ПІДТРИМУВАНІ ФАЙЛИ",
    aiOutput: "AI ВИХІД",
    useCase: "СФЕРА ВИКОРИСТАННЯ",
    analyzeDocument: "Аналіз документа",
    dropFile: "Перетягни файл або натисни для завантаження",
    dropHint:
      "Найкраще для договорів, NDA, HR-політик, сервісних угод, DPA та документів постачальників.",
    selected: "Обрано",
    optionalText: "Текст для аналізу",
    optionalTextPlaceholder:
      "Встав текст договору або додай контекст для юридичного аналізу...",
    runReview: "Запустити юридичний аналіз",
    documentView: "Перегляд документа",
    extractedText:
      "Попередній перегляд завантаженого або проаналізованого контенту.",
    riskAssessment: "AI-оцінка ризиків",
    structuredFindings:
      "Структуровані висновки для юридичного та бізнес-аналізу.",
    documentType: "ТИП ДОКУМЕНТА",
    issuesDetected: "ЗНАЙДЕНО ПРОБЛЕМ",
    docLanguage: "МОВА ДОКУМЕНТА",
    observations: "СПОСТЕРЕЖЕННЯ ШІ",
    observationsHint:
      "Практичні тривожні ознаки, які помітив ШІ. Це не юридичні висновки, вони не посилаються на закон: перевірте їх самі.",
    quickAssessment: "ШВИДКА ОЦІНКА",
    recommendation: "РЕКОМЕНДАЦІЯ",
    noAnalysis:
      "Аналізу ще немає. Завантаж файл або встав текст і запусти перевірку.",
    medium: "СЕРЕДНІЙ",
    high: "ВИСОКИЙ",
    low: "НИЗЬКИЙ",
    legal: "Юридичні, HR та SMB процеси",
    aiStructured: "Structured JSON + аналіз ризиків",
    fileTypes: "PDF, DOCX, TXT",
    analyzing: "Аналізую...",
    ready: "Готово до перевірки",
    noPreview: "Контент ще не завантажено.",
    fileAttached: "Файл додано",
    extractedTextLabel: "Витягнутий текст",
    uploadRequired: "Спочатку завантаж файл або встав текст.",
    unknownError: "Щось пішло не так під час аналізу.",
    httpErrors: {
      413: "Файл завеликий або текст задовгий.",
      415: "Цей тип файлу не підтримується. Завантажте PDF, DOCX, TXT або MD.",
      422: "Не вдалося прочитати документ. Спробуйте інший файл або вставте текст.",
      429: "Забагато перевірок за короткий час. Спробуйте за кілька хвилин.",
    },
    summaryFallback:
      "Документ оброблено, але модель не повернула короткий висновок.",
    citations: "ЦИТОВАНЕ ЗАКОНОДАВСТВО",
    citationsHint: "Розділи офіційного тексту, на які спираються висновки.",
    noRelevantLaw: "У базі законів не знайдено відповідного розділу, тому ризики не наводяться.",
    retrievalOff: "Пошук законів не підключено; висновки без цитат приховано.",
    agentSteps: "Кроки дослідження агента",
    disclaimer: "LegisFlow виділяє можливі ризики для перевірки кваліфікованою особою. Це не юридична консультація.",
    riskProfile: "ПРОФІЛЬ РИЗИКІВ",
    guideName: "Офіцер Лекс",
    guideClose: "Сховати підказку",
    guideShow: "Показати підказку",
    guide: {
      start: "Привіт, я Лекс. Завантажте договір або вставте текст нижче. Я підкажу, на що звернути увагу.",
      run: "Можемо починати. Натисніть чорну кнопку для перевірки.",
      loading: "Перевіряю документ. Лупа вже на чергуванні.",
      high: "Почніть із пунктів високого ризику. Звірте їх із наведеними джерелами.",
      review: "Порівняйте висновки з текстом договору. Перевірте джерела, якщо вони є.",
      nolaw: "Зауважень немає, але ризики все одно можливі. Перечитайте договір.",
      error: "Перевірка не вдалася. Прочитайте повідомлення нижче й перевірте файл або текст.",
    },
  },
  ru: {
    badge: "LEGAL AI WORKSPACE",
    title: "LegisFlow",
    subtitle:
      "AI-агент юридического комплаенса для договоров, HR-документов и внутренних политик. Загрузите файл или вставьте текст, проверьте содержимое и получите структурированный отчёт о рисках.",
    supportedFiles: "ПОДДЕРЖИВАЕМЫЕ ФАЙЛЫ",
    aiOutput: "РЕЗУЛЬТАТ AI",
    useCase: "ПРИМЕНЕНИЕ",
    analyzeDocument: "Анализ документа",
    dropFile: "Перетащите файл или нажмите для загрузки",
    dropHint:
      "Подходит для договоров, NDA, HR-политик, сервисных соглашений, DPA и документов поставщиков.",
    selected: "Выбрано",
    optionalText: "Текст для анализа",
    optionalTextPlaceholder:
      "Вставьте текст договора или добавьте контекст для юридической проверки...",
    runReview: "Запустить юридическую проверку",
    documentView: "Просмотр документа",
    extractedText: "Предпросмотр загруженного или проанализированного текста.",
    riskAssessment: "AI-оценка рисков",
    structuredFindings: "Структурированные выводы для юридической и бизнес-проверки.",
    documentType: "ТИП ДОКУМЕНТА",
    issuesDetected: "НАЙДЕНО ПРОБЛЕМ",
    docLanguage: "ЯЗЫК ДОКУМЕНТА",
    observations: "НАБЛЮДЕНИЯ ИИ",
    observationsHint:
      "Практические тревожные признаки, замеченные ИИ. Это не юридические выводы, они не ссылаются на закон: проверьте их сами.",
    quickAssessment: "КРАТКАЯ ОЦЕНКА",
    recommendation: "РЕКОМЕНДАЦИЯ",
    noAnalysis:
      "Анализа пока нет. Загрузите файл или вставьте текст и запустите проверку.",
    medium: "СРЕДНИЙ",
    high: "ВЫСОКИЙ",
    low: "НИЗКИЙ",
    legal: "Юридические, HR и SMB процессы",
    aiStructured: "Structured JSON + анализ рисков",
    fileTypes: "PDF, DOCX, TXT",
    analyzing: "Анализирую...",
    ready: "Готово к проверке",
    noPreview: "Содержимое ещё не загружено.",
    fileAttached: "Файл прикреплён",
    extractedTextLabel: "Извлечённый текст",
    uploadRequired: "Сначала загрузите файл или вставьте текст.",
    unknownError: "Во время анализа что-то пошло не так.",
    httpErrors: {
      413: "Файл слишком большой или текст слишком длинный.",
      415: "Этот тип файла не поддерживается. Загрузите PDF, DOCX, TXT или MD.",
      422: "Не удалось прочитать документ. Попробуйте другой файл или вставьте текст.",
      429: "Слишком много проверок за короткое время. Попробуйте через несколько минут.",
    },
    summaryFallback:
      "Документ обработан, но модель не вернула краткий вывод.",
    citations: "ЦИТИРУЕМОЕ ЗАКОНОДАТЕЛЬСТВО",
    citationsHint: "Разделы официального текста, на которые опираются выводы.",
    noRelevantLaw: "В базе законов не найден подходящий раздел, поэтому риски не указаны.",
    retrievalOff: "Поиск по законам не подключён; выводы без цитат скрыты.",
    agentSteps: "Шаги исследования агента",
    disclaimer: "LegisFlow выделяет возможные риски для проверки квалифицированным специалистом. Это не юридическая консультация.",
    riskProfile: "ПРОФИЛЬ РИСКОВ",
    guideName: "Офицер Лекс",
    guideClose: "Скрыть подсказку",
    guideShow: "Показать подсказку",
    guide: {
      start: "Привет, я Лекс. Загрузите договор или вставьте текст ниже. Подскажу, на что обратить внимание.",
      run: "Можно начинать. Нажмите чёрную кнопку для проверки.",
      loading: "Проверяю документ. Лупа уже на дежурстве.",
      high: "Начните с пунктов высокого риска. Сравните их с указанными источниками.",
      review: "Сопоставьте выводы с текстом договора. Если есть ссылки, проверьте источники.",
      nolaw: "Замечаний нет, но риски всё ещё возможны. Перечитайте договор.",
      error: "Проверка не удалась. Прочитайте сообщение ниже и проверьте файл или текст.",
    },
  },
  de: {
    badge: "LEGAL AI WORKSPACE",
    title: "LegisFlow",
    subtitle:
      "KI-Agent für rechtliche Compliance von Verträgen, HR-Dokumenten und Richtlinien. Datei hochladen oder Text einfügen, Inhalt prüfen und eine strukturierte Risikobewertung erstellen.",
    supportedFiles: "UNTERSTÜTZTE DATEIEN",
    aiOutput: "KI-AUSGABE",
    useCase: "EINSATZBEREICH",
    analyzeDocument: "Dokument analysieren",
    dropFile: "Datei ablegen oder zum Hochladen klicken",
    dropHint:
      "Geeignet für Verträge, NDAs, HR-Richtlinien, Dienstleistungsverträge, AVVs und Lieferantendokumente.",
    selected: "Ausgewählt",
    optionalText: "Text zur Analyse",
    optionalTextPlaceholder:
      "Vertragstext einfügen oder Kontext für die rechtliche Prüfung ergänzen...",
    runReview: "Rechtliche Prüfung starten",
    documentView: "Dokumentansicht",
    extractedText: "Vorschau des hochgeladenen oder analysierten Inhalts.",
    riskAssessment: "KI-Risikobewertung",
    structuredFindings: "Strukturierte Ergebnisse für rechtliche und geschäftliche Prüfung.",
    documentType: "DOKUMENTTYP",
    issuesDetected: "GEFUNDENE PROBLEME",
    docLanguage: "DOKUMENTSPRACHE",
    observations: "KI-BEOBACHTUNGEN",
    observationsHint:
      "Praktische Warnzeichen, die der KI aufgefallen sind. Sie sind keine rechtlichen Feststellungen und nennen kein Gesetz: bitte selbst prüfen.",
    quickAssessment: "KURZBEWERTUNG",
    recommendation: "EMPFEHLUNG",
    noAnalysis:
      "Noch keine Analyse. Datei hochladen oder Text einfügen und die Prüfung starten.",
    medium: "MITTEL",
    high: "HOCH",
    low: "NIEDRIG",
    legal: "Recht, HR, KMU-Prozesse",
    aiStructured: "Structured JSON + Risikoprüfung",
    fileTypes: "PDF, DOCX, TXT",
    analyzing: "Analysiere...",
    ready: "Bereit zur Prüfung",
    noPreview: "Noch kein Inhalt geladen.",
    fileAttached: "Datei angehängt",
    extractedTextLabel: "Extrahierter Text",
    uploadRequired: "Bitte zuerst eine Datei hochladen oder Text einfügen.",
    unknownError: "Bei der Analyse ist ein Fehler aufgetreten.",
    httpErrors: {
      413: "Die Datei ist zu groß oder der Text zu lang.",
      415: "Dieser Dateityp wird nicht unterstützt. Bitte PDF, DOCX, TXT oder MD hochladen.",
      422: "Das Dokument konnte nicht gelesen werden. Andere Datei versuchen oder Text einfügen.",
      429: "Zu viele Prüfungen in kurzer Zeit. Bitte in ein paar Minuten erneut versuchen.",
    },
    summaryFallback:
      "Das Dokument wurde verarbeitet, aber das Modell hat keine Zusammenfassung geliefert.",
    citations: "ZITIERTE RECHTSVORSCHRIFTEN",
    citationsHint: "Abschnitte des amtlichen Textes, auf die sich die Ergebnisse stützen.",
    noRelevantLaw: "Im Rechtskorpus wurde kein passender Abschnitt gefunden, daher werden keine Risiken angegeben.",
    retrievalOff: "Die Rechtssuche ist nicht verbunden; Ergebnisse ohne Zitat werden ausgeblendet.",
    agentSteps: "Rechercheschritte des Agenten",
    disclaimer: "LegisFlow zeigt mögliche Risiken zur Prüfung durch eine qualifizierte Person auf. Es handelt sich nicht um Rechtsberatung.",
    riskProfile: "RISIKOPROFIL",
    guideName: "Officer Lex",
    guideClose: "Hinweis ausblenden",
    guideShow: "Hinweis anzeigen",
    guide: {
      start: "Hallo, ich bin Lex. Lade einen Vertrag hoch oder füge unten den Text ein.",
      run: "Bereit? Starte die Prüfung mit der schwarzen Taste.",
      loading: "Ich prüfe das Dokument. Die Lupe hat Dienst.",
      high: "Beginne mit den hohen Risiken und vergleiche die Klauseln mit den Quellen.",
      review: "Vergleiche die Hinweise mit dem Vertrag und prüfe die verfügbaren Quellen.",
      nolaw: "Keine Hinweise gefunden. Risiken sind trotzdem möglich. Lies den Vertrag noch einmal.",
      error: "Die Prüfung ist fehlgeschlagen. Lies die Meldung unten und prüfe die Datei oder den Text.",
    },
  },
  cs: {
    badge: "LEGAL AI WORKSPACE",
    title: "LegisFlow",
    subtitle:
      "AI agent pro právní compliance smluv, HR dokumentů a interních politik. Nahraj soubor nebo vlož text, zkontroluj obsah a vygeneruj strukturované hodnocení rizik.",
    supportedFiles: "PODPOROVANÉ SOUBORY",
    aiOutput: "AI VÝSTUP",
    useCase: "POUŽITÍ",
    analyzeDocument: "Analýza dokumentu",
    dropFile: "Přetáhni soubor nebo klikni pro nahrání",
    dropHint:
      "Ideální pro smlouvy, NDA, HR politiky, servisní smlouvy, DPA a vendor dokumenty.",
    selected: "Vybráno",
    optionalText: "Text pro analýzu",
    optionalTextPlaceholder:
      "Vlož text smlouvy nebo doplň kontext pro právní kontrolu...",
    runReview: "Spustit právní kontrolu",
    documentView: "Zobrazení dokumentu",
    extractedText: "Náhled nahraného nebo analyzovaného obsahu.",
    riskAssessment: "AI hodnocení rizik",
    structuredFindings:
      "Strukturované závěry pro právní a business revizi.",
    documentType: "TYP DOKUMENTU",
    issuesDetected: "NALEZENÉ PROBLÉMY",
    docLanguage: "JAZYK DOKUMENTU",
    observations: "POSTŘEHY AI",
    observationsHint:
      "Praktické varovné signály, kterých si AI všimla. Nejde o právní závěry a necitují žádný zákon: ověřte je sami.",
    quickAssessment: "RYCHLÉ HODNOCENÍ",
    recommendation: "DOPORUČENÍ",
    noAnalysis:
      "Zatím žádná analýza. Nahraj soubor nebo vlož text a spusť kontrolu.",
    medium: "STŘEDNÍ",
    high: "VYSOKÉ",
    low: "NÍZKÉ",
    legal: "Právo, HR, SMB operace",
    aiStructured: "Structured JSON + kontrola rizik",
    fileTypes: "PDF, DOCX, TXT",
    analyzing: "Analyzuji...",
    ready: "Připraveno ke kontrole",
    noPreview: "Obsah zatím není načten.",
    fileAttached: "Soubor připojen",
    extractedTextLabel: "Extrahovaný text",
    uploadRequired: "Nejprve nahraj soubor nebo vlož text.",
    unknownError: "Během analýzy došlo k chybě.",
    httpErrors: {
      413: "Soubor je příliš velký nebo je text příliš dlouhý.",
      415: "Tento typ souboru není podporován. Nahrajte PDF, DOCX, TXT nebo MD.",
      422: "Dokument se nepodařilo přečíst. Zkuste jiný soubor nebo vložte text.",
      429: "Příliš mnoho kontrol v krátké době. Zkuste to za pár minut.",
    },
    summaryFallback:
      "Dokument byl zpracován, ale model nevrátil stručné shrnutí.",
    citations: "CITOVANÉ PŘEDPISY",
    citationsHint: "Ustanovení oficiálního textu, o která se zjištění opírají.",
    noRelevantLaw: "V korpusu předpisů nebylo nalezeno relevantní ustanovení, proto nejsou uvedena žádná rizika.",
    retrievalOff: "Vyhledávání v předpisech není připojeno; zjištění bez citace jsou skryta.",
    agentSteps: "Kroky rešerše agenta",
    disclaimer: "LegisFlow upozorňuje na možná rizika k posouzení kvalifikovanou osobou. Nejde o právní poradenství.",
    riskProfile: "PROFIL RIZIK",
    guideName: "Strážník Lex",
    guideClose: "Skrýt nápovědu",
    guideShow: "Zobrazit nápovědu",
    guide: {
      start: "Ahoj, jsem Lex. Nahraj smlouvu nebo vlož text níže. Ukážu ti, na co se zaměřit.",
      run: "Černým tlačítkem spustíš kontrolu.",
      loading: "Kontroluji dokument. Lupa už má službu.",
      high: "Začni u ustanovení s vysokým rizikem a porovnej je s uvedenými zdroji.",
      review: "Porovnej zjištění s textem smlouvy a ověř dostupné zdroje.",
      nolaw: "Bez připomínek. Rizika přesto mohou existovat. Přečti si smlouvu znovu.",
      error: "Kontrola se nezdařila. Přečti si zprávu níže a zkontroluj soubor nebo text.",
    },
  },
};

function getSeverityStyle(severity: Severity) {
  if (severity === "High") {
    return "border-red-200 bg-red-50 text-red-700";
  }
  if (severity === "Medium") {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  return "border-sky-200 bg-sky-50 text-sky-700";
}

// One palette for badges, card accents, the profile bar and document highlights (globals.css).
const SEVERITY_ACCENT: Record<Severity, string> = {
  High: "bg-rose-500",
  Medium: "bg-amber-400",
  Low: "bg-sky-400",
};
const SEVERITIES: Severity[] = ["High", "Medium", "Low"];

function getSeverityLabel(severity: Severity, t: Translation) {
  if (severity === "High") return t.high;
  if (severity === "Medium") return t.medium;
  return t.low;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- API payload shape varies; normalised field by field below
function extractAnalysis(payload: any): AnalysisResult {
  const data = payload?.object ?? payload ?? {};
  return {
    summary: data.summary ?? "",
    documentType: data.documentType ?? data.document_type ?? "General document",
    documentLanguage: data.documentLanguage ?? "",
    risks: Array.isArray(data.risks) ? data.risks : [],
    observations: Array.isArray(data.observations) ? data.observations : [],
    citations: Array.isArray(data.citations) ? data.citations : [],
    noRelevantLaw: Boolean(data.noRelevantLaw),
    retrievalAvailable: data.retrievalAvailable !== false,
    extractedText: data.extractedText ?? "",
    agentSteps: Array.isArray(data.agentSteps) ? data.agentSteps : [],
  };
}

export default function Page() {
  const [paused, setPaused] = useState(false);
  const [lang, setLang] = useState<Lang>("en");
  const t: Translation = useMemo(() => translations[lang], [lang]);

  useEffect(() => {
    document.documentElement.lang = HTML_LANG[lang]; // screen readers and hyphenation follow the UI language
  }, [lang]);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [noteText, setNoteText] = useState("");
  const [previewText, setPreviewText] = useState("");
  const chime = useReviewChime();
  const soundLabel = {
    en: ["Completion sound", "Sound unavailable"],
    uk: ["Звук після перевірки", "Звук недоступний"],
    ru: ["Звук после проверки", "Звук недоступен"],
    de: ["Ton nach Prüfung", "Ton nicht verfügbar"],
    cs: ["Zvuk po kontrole", "Zvuk není dostupný"],
  }[lang];
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const guideStep: GuideStep = errorText
    ? "error"
    : loading
    ? "loading"
    : analysis
      ? analysis.risks.some((r) => r.severity === "High") // the "high" hint promises law citations
        ? "high"
        : analysis.risks.length || analysis.observations.length
          ? "review"
          : "nolaw"
      : selectedFile || noteText.trim()
        ? "run"
        : "start";

  const highlightedHtml = useMemo(() => {
    if (!previewText) return "";
    if (!analysis) return escapeHtml(previewText);
    const quotes = analysis.observations.map((o) => ({ clause: o.quote, severity: o.severity }));
    return buildHighlightedHtml(previewText, [...analysis.risks, ...quotes]);
  }, [previewText, analysis]);

  const handlePickFile = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (file: File | null) => {
    if (!file) return;

    setSelectedFile(file);
    setAnalysis(null);
    setErrorText("");

    if (file.type === "text/plain" || file.name.toLowerCase().endsWith(".txt")) {
      try {
        const txt = await file.text();
        setPreviewText(txt);
      } catch {
        setPreviewText(`${t.fileAttached}: ${file.name}`);
      }
      return;
    }

    setPreviewText(`${t.fileAttached}: ${file.name}`);
  };

  const handleAnalyze = async () => {
    if (!selectedFile && !noteText.trim()) {
      setErrorText(t.uploadRequired);
      return;
    }

    chime.arm();
    setLoading(true);
    setErrorText("");
    setAnalysis(null);

    try {
      const formData = new FormData();

      if (selectedFile) {
        formData.append("file", selectedFile);
      }

      if (noteText.trim()) {
        formData.append("documentText", noteText.trim());
      }
      formData.append("language", lang);

      const res = await fetch("/api/analyze", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        // the server's own message is English; show the user's language instead of raw JSON
        throw new Error(t.httpErrors[res.status] ?? t.unknownError);
      }

      const payload = await res.json();
      const normalized = extractAnalysis(payload);
      setAnalysis(normalized);
      const report = payload?.object ?? payload;
      if (Array.isArray(report?.risks) || Array.isArray(report?.observations)) chime.finish();

      if (normalized.extractedText) {
        setPreviewText(normalized.extractedText);
      } else if (noteText.trim()) {
        setPreviewText(noteText.trim());
      }
    } catch (error: unknown) {
      setErrorText(error instanceof Error ? error.message : t.unknownError);
    } finally {
      setLoading(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className="relative min-h-screen overflow-hidden bg-white text-black">
      <AnimatedBackground paused={paused} />

      <motion.main
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: "easeOut" }}
        className="lex-workspace relative z-10 mx-auto max-w-[1540px] px-4 py-5 md:px-6 md:py-6"
      >
        <header className="mb-5 grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="lex-pane lex-hero relative isolate overflow-hidden">
            <div className="relative flex flex-wrap items-center justify-between gap-4">
              <div className="lex-signature">
                <Scale size={23} strokeWidth={1.3} aria-hidden />
                {t.badge}
              </div>
              <div className="lex-languages">
                <Globe className="mx-1.5" size={15} strokeWidth={1.4} aria-hidden />
                {LANGS.map(([code, label]) => (
                  <LanguageButton key={code} lang={code} current={lang} onClick={setLang}>
                    {label}
                  </LanguageButton>
                ))}
              </div>
            </div>
            <h1 className="relative">{t.title}</h1>
            <p className="relative max-w-3xl text-balance leading-7 lg:max-w-lg">{t.subtitle}</p>
            <ChessGame paused={paused} />
          </div>

          <div className="lex-pane lex-details">
            <InfoCard icon={FileText} title={t.supportedFiles} value={t.fileTypes} />
            <InfoCard icon={Braces} title={t.aiOutput} value={t.aiStructured} />
            <InfoCard icon={BriefcaseBusiness} title={t.useCase} value={t.legal} />
          </div>
        </header>

        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.12 }}
          className="lex-panels grid gap-4 xl:grid-cols-[1fr_1.36fr_1.14fr]"
        >
          <div className="lex-pane lex-panel">
            <div className="mb-4 flex items-center gap-2.5">
              <h2 className="lex-heading"><span aria-hidden="true">01</span>
                {t.analyzeDocument}
              </h2>
            </div>

            <GuideMascot paused={paused} onPausedChange={setPaused} lang={lang} step={guideStep} hints={t.guide} name={t.guideName} closeLabel={t.guideClose} showLabel={t.guideShow} />

            <input
              disabled={loading}
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.txt"
              className="hidden"
              onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
            />

            <button
              type="button"
              disabled={loading}
              onClick={handlePickFile}
              className="lex-upload group mb-4 flex w-full flex-col items-center justify-center rounded-[26px] border border-dashed border-zinc-300 bg-zinc-50 px-5 py-10 text-center transition hover:border-zinc-400 hover:bg-white"
            >
              <div className="mb-3 rounded-2xl border border-black/5 bg-white p-3 shadow-sm">
                <FileText className="h-9 w-9 text-zinc-700" />
              </div>

              <div className="text-lg font-light text-zinc-900">
                {t.dropFile}
              </div>

              <p className="mt-3 max-w-sm text-sm leading-6 text-zinc-500">
                {t.dropHint}
              </p>

              {selectedFile && (
                <div className="mt-5 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-700">
                  {t.selected}: {selectedFile.name}
                </div>
              )}
            </button>

            <div className="mb-2 text-[11px] font-medium uppercase tracking-[0.24em] text-zinc-500">
              {t.optionalText}
            </div>

            <textarea
              id="guide-text"
              disabled={loading}
              value={noteText}
              onChange={(e) => {
                setNoteText(e.target.value);
                setAnalysis(null);
                setErrorText("");
              }}
              placeholder={t.optionalTextPlaceholder}
              className="min-h-[160px] w-full rounded-[22px] border border-zinc-200 bg-white p-4 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-zinc-400"
            />

            <button
              id="guide-run"
              onClick={handleAnalyze}
              disabled={loading || (!selectedFile && !noteText.trim())}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-[22px] bg-black px-5 py-3.5 text-sm font-medium text-white shadow-[0_12px_30px_rgba(0,0,0,0.18)] transition duration-300 hover:-translate-y-0.5 hover:bg-zinc-800 hover:shadow-[0_18px_34px_rgba(0,0,0,0.22)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t.analyzing}
                </>
              ) : (
                <>
                  <ScanText className="h-4 w-4" />
                  {t.runReview}
                </>
              )}
            </button>

            <button type="button" aria-pressed={chime.enabled && !chime.unavailable}
              disabled={chime.unavailable} onClick={chime.toggle}
              className="mx-auto mt-2 flex min-h-10 items-center justify-center gap-2 rounded-full px-3 text-xs font-medium text-zinc-600 hover:bg-zinc-50 aria-pressed:text-emerald-800 disabled:opacity-60">
              {chime.enabled && !chime.unavailable ? <Bell size={15} /> : <BellOff size={15} />}
              {soundLabel[chime.unavailable ? 1 : 0]}
              <span aria-hidden className="relative h-4 w-7 rounded-full bg-zinc-300" style={{ backgroundColor: chime.enabled && !chime.unavailable ? "#166653" : undefined }}>
                <span className="absolute top-0.5 h-3 w-3 rounded-full bg-white shadow-sm" style={{left:chime.enabled && !chime.unavailable ? 14 : 2}} />
              </span>
            </button>
            {errorText && (
              <div id="guide-error" tabIndex={-1} className="mt-4 rounded-[20px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {errorText}
              </div>
            )}
          </div>

          <div className="lex-pane lex-panel">
            <div className="mb-4">
              <h2 className="lex-heading"><span aria-hidden="true">02</span>
                {t.documentView}
              </h2>
              <p className="mt-1 max-w-[42ch] text-sm leading-6 text-zinc-500">
                {t.extractedText}
              </p>
            </div>

            <div className="lex-paper overflow-y-auto rounded-[26px] border border-zinc-200/90 bg-white/70 p-6 shadow-inner">
              {previewText ? (
                <div>
                  <div className="mb-3 text-[11px] font-medium uppercase tracking-[0.24em] text-zinc-500">
                    {t.extractedTextLabel}
                  </div>
                  <div
                    className="document-highlight text-[14px] leading-8 tracking-[0.01em] text-zinc-800"
                    dangerouslySetInnerHTML={{ __html: highlightedHtml }}
                  />
                </div>
              ) : (
                <div className="flex h-full flex-col items-center justify-center text-center text-zinc-400">
                  <FileText className="mb-3 h-10 w-10" />
                  <p className="text-sm">{t.noPreview}</p>
                </div>
              )}
            </div>
          </div>

          <div className="lex-pane lex-panel">
            <div className="lex-status mb-5 flex items-start justify-between gap-3">
              <div>
                <h2 className="lex-heading"><span aria-hidden="true">03</span>
                  {t.riskAssessment}
                </h2>
                <p className="mt-1 max-w-[42ch] text-sm leading-6 text-zinc-500">
                  {t.structuredFindings}
                </p>
              </div>

              {analysis?.risks?.length ? (
                <div
                  className={`rounded-full border px-3 py-1.5 text-[11px] font-medium tracking-[0.2em] ${
                    analysis.risks.some((r) => r.severity === "High")
                      ? getSeverityStyle("High")
                      : analysis.risks.some((r) => r.severity === "Medium")
                      ? getSeverityStyle("Medium")
                      : getSeverityStyle("Low")
                  }`}
                >
                  {analysis.risks.some((r) => r.severity === "High")
                    ? t.high
                    : analysis.risks.some((r) => r.severity === "Medium")
                    ? t.medium
                    : t.low}
                </div>
              ) : (
                <div className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-600">
                  {t.ready}
                </div>
              )}
            </div>

            {analysis ? (
              <div className="space-y-4">
                <div className="grid gap-3 md:grid-cols-3">
                  <MetricCard
                    title={t.documentType}
                    value={analysis.documentType || "General document"}
                  />
                  <MetricCard
                    title={t.issuesDetected}
                    value={String(analysis.risks.length)}
                  />
                  <MetricCard
                    title={t.docLanguage}
                    value={analysis.documentLanguage || "—"}
                  />
                </div>

                {analysis.risks.length > 0 && <RiskProfile risks={analysis.risks} t={t} />}

                <div className="rounded-[24px] border border-zinc-200/90 bg-white/70 p-4">
                  <div className="mb-2 text-[11px] font-medium uppercase tracking-[0.24em] text-zinc-500">
                    {t.quickAssessment}
                  </div>
                  <p className="text-pretty text-sm leading-7 text-zinc-800">
                    {analysis.summary || t.summaryFallback}
                  </p>
                </div>

                <div className="max-h-[560px] space-y-4 overflow-y-auto pr-1">
                  {analysis.risks.length > 0 ? (
                    analysis.risks.map((risk, idx) => (
                      <motion.div
                        data-guide-risk={risk.severity}
                        tabIndex={-1}
                        key={`${risk.reason}-${idx}`}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ type: "spring", stiffness: 260, damping: 24, delay: idx * 0.06 }}
                        whileHover={{ y: -3 }}
                        className="relative overflow-hidden rounded-[26px] border border-zinc-200 bg-white p-5 pl-6 shadow-[0_10px_30px_rgba(0,0,0,0.04)] transition-shadow duration-300 hover:shadow-[0_16px_34px_rgba(0,0,0,0.07)]"
                      >
                        <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1.5 ${SEVERITY_ACCENT[risk.severity] ?? SEVERITY_ACCENT.Low}`} />
                        <div className="mb-3 flex items-start justify-between gap-3">
                          <p className="max-w-[34ch] text-sm font-medium leading-6 text-zinc-900">
                            {risk.reason}
                          </p>

                          <span
                            className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-medium tracking-[0.2em] ${getSeverityStyle(
                              risk.severity
                            )}`}
                          >
                            {getSeverityLabel(risk.severity, t)}
                          </span>
                        </div>

                        <div className="rounded-[18px] border border-zinc-200 bg-zinc-50 px-4 py-3 italic text-sm leading-6 text-zinc-600">
                          “{risk.clause}”
                        </div>

                        {risk.suggestion && (
                          <div className="mt-3 rounded-[18px] border border-emerald-200 bg-emerald-50 p-4">
                            <div className="mb-2 flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.24em] text-emerald-700">
                              <CheckCircle2 className="h-4 w-4" />
                              {t.recommendation}
                            </div>

                            <p className="text-sm leading-6 text-zinc-800">
                              {risk.suggestion}
                            </p>
                          </div>
                        )}

                        {risk.citations?.length ? (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {risk.citations.map((id) => {
                              const c = analysis.citations.find((x) => x.id === id);
                              return c ? <CitationChip key={id} citation={c} /> : null;
                            })}
                          </div>
                        ) : null}
                      </motion.div>
                    ))
                  ) : (
                    <div className="rounded-[24px] border border-zinc-200/90 bg-white/70 p-4 text-sm leading-6 text-zinc-600">
                      {!analysis.retrievalAvailable
                        ? t.retrievalOff
                        : analysis.noRelevantLaw
                          ? t.noRelevantLaw
                          : t.noAnalysis}
                    </div>
                  )}
                </div>

                {analysis.observations.length > 0 && (
                  <section aria-labelledby="observations-heading" className="rounded-[24px] border border-zinc-200/90 bg-white/70 p-4">
                    <h3 tabIndex={-1} id="observations-heading" className="mb-1 flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.24em] text-zinc-500">
                      <Eye className="h-4 w-4" aria-hidden="true" />
                      {t.observations}
                    </h3>
                    <p className="mb-3 text-xs text-zinc-500">{t.observationsHint}</p>
                    <ul className="space-y-3">
                      {analysis.observations.map((o, idx) => (
                        <motion.li
                          key={`${o.title}-${idx}`}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ type: "spring", stiffness: 260, damping: 24, delay: idx * 0.05 }}
                          className="relative overflow-hidden rounded-[18px] border border-zinc-200 bg-white p-4 pl-5"
                        >
                          <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1 ${SEVERITY_ACCENT[o.severity] ?? SEVERITY_ACCENT.Low}`} />
                          <div className="mb-1 flex items-start justify-between gap-3">
                            <p className="text-sm font-medium leading-6 text-zinc-900">{o.title}</p>
                            <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-medium tracking-[0.2em] ${getSeverityStyle(o.severity)}`}>
                              {getSeverityLabel(o.severity, t)}
                            </span>
                          </div>
                          <p className="text-sm leading-6 text-zinc-700">{o.detail}</p>
                          {o.quote ? (
                            <p className="mt-2 rounded-[14px] bg-zinc-50 px-3 py-2 text-sm italic leading-6 text-zinc-600">“{o.quote}”</p>
                          ) : null}
                        </motion.li>
                      ))}
                    </ul>
                  </section>
                )}

                {analysis.citations.length > 0 && (
                  <section aria-labelledby="citations-heading" className="rounded-[24px] border border-zinc-200/90 bg-white/70 p-4">
                    <h3 id="citations-heading" className="mb-1 flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.24em] text-zinc-500">
                      <BookOpen className="h-4 w-4" aria-hidden="true" />
                      {t.citations}
                    </h3>
                    <p className="mb-3 text-xs text-zinc-500">{t.citationsHint}</p>
                    <ul className="space-y-3">
                      {analysis.citations.map((c) => (
                        <li key={c.id} id={`citation-${c.id}`} className="rounded-[18px] border border-zinc-200 bg-white p-3">
                          <a
                            href={c.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-900 underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
                          >
                            {citationLabel(c)}
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                          <p className="text-xs text-zinc-500">{c.source_title}</p>
                          <p className="mt-2 line-clamp-4 text-sm leading-6 text-zinc-700">{c.text}</p>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {analysis.agentSteps.length > 0 && (
                  <details className="rounded-[24px] border border-zinc-200/90 bg-white/70 p-4 text-sm text-zinc-600">
                    <summary className="cursor-pointer text-[11px] font-medium uppercase tracking-[0.24em] text-zinc-500">
                      {t.agentSteps} ({analysis.agentSteps.length})
                    </summary>
                    <ol className="mt-3 space-y-1 font-mono text-xs">
                      {analysis.agentSteps.map((s, i) => (
                        <li key={i} className="break-words">
                          {s.tool}(“{s.input}”) → {s.results} · {s.ms} ms
                        </li>
                      ))}
                    </ol>
                  </details>
                )}

                <p className="text-xs leading-5 text-zinc-500">{t.disclaimer}</p>
              </div>
            ) : (
              <div className="lex-blank flex flex-col items-center justify-center rounded-[24px] border border-dashed border-zinc-300 bg-zinc-50 text-center text-zinc-400">
                <ShieldCheck className="mb-3 h-10 w-10" />
                <p className="max-w-sm text-sm leading-6">{t.noAnalysis}</p>
              </div>
            )}
          </div>
        </motion.section>
      </motion.main>
    </div>
    </MotionConfig>
  );
}

function RiskProfile({ risks, t }: { risks: RiskItem[]; t: Translation }) {
  const counts = SEVERITIES.map((sev) => ({ sev, n: risks.filter((r) => r.severity === sev).length }));
  return (
    <div className="rounded-[24px] border border-zinc-200/90 bg-white/70 p-4">
      <div className="mb-3 text-[11px] font-medium uppercase tracking-[0.24em] text-zinc-500">{t.riskProfile}</div>
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-zinc-100" role="img"
        aria-label={counts.map(({ sev, n }) => `${getSeverityLabel(sev, t)}: ${n}`).join(", ")}>
        {counts.map(({ sev, n }, i) =>
          n ? (
            <motion.div
              key={sev}
              className={SEVERITY_ACCENT[sev]}
              initial={{ width: 0 }}
              animate={{ width: `${(n / risks.length) * 100}%` }}
              transition={{ duration: 0.8, delay: 0.15 + i * 0.12, ease: [0.22, 1, 0.36, 1] }}
            />
          ) : null,
        )}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-zinc-600">
        {counts.map(({ sev, n }) => (
          <li key={sev} className="inline-flex items-center gap-2">
            <span aria-hidden="true" className={`h-2 w-2 rounded-full ${SEVERITY_ACCENT[sev]}`} />
            <span className="tracking-[0.16em]">{getSeverityLabel(sev, t)}</span>
            <span className="font-medium tabular-nums text-zinc-900">{n}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function citationLabel(c: Citation) {
  return `${c.section}${c.paragraph ? ` (${c.paragraph})` : ""}${c.heading ? ` · ${c.heading}` : ""}`;
}

function CitationChip({ citation }: { citation: Citation }) {
  return (
    <a
      href={`#citation-${citation.id}`}
      className="inline-flex items-center gap-1.5 rounded-full border border-zinc-300 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
    >
      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
      {citation.section}
      {citation.paragraph ? ` (${citation.paragraph})` : ""}
    </a>
  );
}

function LanguageButton({
  lang,
  current,
  onClick,
  children,
}: {
  lang: Lang;
  current: Lang;
  onClick: (lang: Lang) => void;
  children: React.ReactNode;
}) {
  const active = lang === current;

  return (
    <button
      onClick={() => onClick(lang)}
      aria-pressed={active}
    >
      {children}
    </button>
  );
}

function InfoCard({ title, value, icon: Icon }: { title: string; value: string; icon: typeof FileText }) {
  return (
    <div className="lex-detail">
      <Icon aria-hidden size={20} strokeWidth={1.4} />
      <div>
        <div className="lex-caption">{title}</div>
        <div className="mt-1">{value}</div>
      </div>
    </div>
  );
}

function MetricCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-[20px] border border-zinc-200/90 bg-white/70 p-4">
      <div className="hyphens-auto break-words text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-500">
        {title}
      </div>
      <div className="mt-2 text-[15px] font-medium leading-7 text-zinc-950">
        {value}
      </div>
    </div>
  );
}

function AnimatedBackground({ paused }: { paused: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <motion.div
        className="absolute left-[-120px] top-[-80px] h-[360px] w-[360px] rounded-full bg-zinc-200/70 blur-[100px]"
        animate={{
          x: [0, 35, -10, 0],
          y: [0, 25, -20, 0],
          scale: [1, 1.08, 0.97, 1],
        }}
        transition={{
          duration: 18,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />

      <motion.div
        className="absolute right-[-120px] top-[14%] h-[420px] w-[420px] rounded-full bg-stone-200/70 blur-[120px]"
        animate={{
          x: [0, -40, 14, 0],
          y: [0, -30, 28, 0],
          scale: [1, 1.05, 0.96, 1],
        }}
        transition={{
          duration: 20,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />

      <motion.div
        className="absolute bottom-[-130px] left-[24%] h-[360px] w-[360px] rounded-full bg-zinc-300/40 blur-[100px]"
        animate={{
          x: [0, 22, -18, 0],
          y: [0, -18, 16, 0],
          scale: [1, 1.04, 0.98, 1],
        }}
        transition={{
          duration: 22,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />

      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.96),transparent_34%),linear-gradient(to_bottom,rgba(255,255,255,0.7),rgba(248,248,248,0.96))]" />
      <ChessField paused={paused} />
    </div>
  );
}
