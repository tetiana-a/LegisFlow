import { NextResponse } from "next/server";
import { openai } from "@ai-sdk/openai";
import { generateObject } from "ai";
import { extractDocumentText, normalizeText } from "@/lib/extract-text";
import { searchLaw } from "@/lib/retrieval";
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
      text = [text, await extractDocumentText(file.name, bytes)].filter(Boolean).join("\n\n");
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
      model: openai(process.env.OPENAI_MODEL || "gpt-4o-mini"),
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
