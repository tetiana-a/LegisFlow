import { NextResponse } from "next/server";
import { generateObject } from "ai";
import { extractDocumentText, normalizeText } from "@/lib/extract-text";
import { searchLaw } from "@/lib/retrieval";
import { analysisModel, canReadPdf, transcribePdf } from "@/lib/model";
import {
  DISCLAIMER,
  SYSTEM_PROMPT,
  buildLawQueries,
  collectCitations,
  findingsSchema,
  formatLawContext,
  keepSupportedRisks,
  languageRule,
} from "@/lib/analysis";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const extraText = formData.get("documentText");

    let text = typeof extraText === "string" ? normalizeText(extraText) : "";
    if (file instanceof File && file.size > 0) {
      const bytes = Buffer.from(await file.arrayBuffer());
      text = [text, await readFile(file.name, bytes)].filter(Boolean).join("\n\n");
    }

    if (!text) {
      return NextResponse.json({ error: "No text found in document" }, { status: 400 });
    }

    // Retrieve law sections for each passage of the document, then let the model cite them.
    const queries = buildLawQueries(text);
    const resultSets = await Promise.all(queries.map((q) => searchLaw(q, 3)));
    const retrievalAvailable = resultSets.every((r) => r !== null);
    const citations = collectCitations(resultSets.map((r) => r ?? []));

    const { object } = await generateObject({
      model: analysisModel(),
      schema: findingsSchema,
      temperature: 0.2,
      system: `${SYSTEM_PROMPT}\n- ${languageRule(formData.get("language"))}`,
      prompt: `LAW SECTIONS:\n${formatLawContext(citations)}\n\n<document>\n${text}\n</document>`,
    });

    const { risks, dropped } = keepSupportedRisks(object, citations);
    const cited = new Set(risks.flatMap((r) => r.citations));

    return NextResponse.json({
      summary: object.summary,
      documentType: object.documentType,
      chunksAnalyzed: queries.length,
      risks,
      citations: citations.filter((c) => cited.has(c.id)),
      noRelevantLaw: citations.length === 0 || object.noRelevantLaw,
      observations: object.observations,
      documentLanguage: object.documentLanguage,
      unsupportedFindingsDropped: dropped,
      retrievalAvailable,
      extractedText: text,
      disclaimer: DISCLAIMER,
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Server error" },
      { status: 500 },
    );
  }
}

/** PDF text layers can be empty or broken (scans, fonts without a character map); the model reads those. */
async function readFile(name: string, bytes: Buffer): Promise<string> {
  if (canReadPdf() && name.toLowerCase().endsWith(".pdf")) {
    try {
      const text = normalizeText(await transcribePdf(bytes));
      if (text) return text;
    } catch {
      // fall back to the text layer below
    }
  }
  return extractDocumentText(name, bytes);
}
