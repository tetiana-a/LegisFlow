import { NextResponse } from "next/server";
import { generateObject } from "ai";
import { extractDocumentText, normalizeText } from "@/lib/extract-text";
import { searchLaw } from "@/lib/retrieval";
import { analysisModel, canReadPdf, transcribePdf } from "@/lib/model";
import { CitationPool, runAgent, type AgentStep } from "@/lib/agent";
import {
  DISCLAIMER,
  checkClauses,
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
    const pool = new CitationPool(collectCitations(resultSets.map((r) => r ?? [])));
    const model = analysisModel();

    // Agent step: the model may search the law again and read whole sections before reviewing.
    let agentSteps: AgentStep[] = [];
    let agentAvailable = true;
    try {
      agentSteps = await runAgent({ model, document: text, pool });
    } catch {
      agentAvailable = false; // the review still runs on the sections found in the first pass
    }
    const citations = pool.all();

    const { object } = await generateObject({
      model,
      schema: findingsSchema,
      temperature: 0.2,
      system: `${SYSTEM_PROMPT}\n- ${languageRule(formData.get("language"))}`,
      prompt: `LAW SECTIONS:\n${formatLawContext(citations)}\n\n<document>\n${text}\n</document>`,
    });

    const supported = keepSupportedRisks(object, citations);
    const { risks, dropped: misquoted } = checkClauses(supported.risks, text);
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
      unsupportedFindingsDropped: supported.dropped,
      misquotedFindingsDropped: misquoted,
      agentSteps,
      agentAvailable,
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
