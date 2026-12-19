import { NextResponse } from "next/server";
import OpenAI from "openai";
import mammoth from "mammoth";
import pdfParse from "pdf-parse";

// Created per request so `next build` works without OPENAI_API_KEY (e.g. in CI).
function getOpenAI() {
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

function cleanJsonString(input: string) {
  return input
    .replace(/```json\s*/gi, "")
    .replace(/```/g, "")
    .trim();
}

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const extraText = formData.get("documentText") as string | null;

    let text = extraText || "";

    if (file) {
      const fileName = file.name.toLowerCase();

      if (fileName.endsWith(".docx")) {
        const buffer = Buffer.from(await file.arrayBuffer());
        const result = await mammoth.extractRawText({ buffer });
        text += "\n" + result.value;
      } else if (fileName.endsWith(".txt") || file.type === "text/plain") {
        const txt = await file.text();
        text += "\n" + txt;
      } else if (fileName.endsWith(".pdf")) {
        const buffer = Buffer.from(await file.arrayBuffer());
        const parsedPdf = await pdfParse(buffer);
        text += "\n" + parsedPdf.text;
      }
    }

    text = text.trim();

    if (!text) {
      return NextResponse.json(
        { error: "No text found in document" },
        { status: 400 }
      );
    }

    const prompt = `
You are a senior legal AI analyst.

Analyze the document and return STRICT JSON only.
Do not use markdown.
Do not wrap the response in triple backticks.

Return exactly this shape:
{
  "summary": "short summary",
  "documentType": "type",
  "chunksAnalyzed": 1,
  "risks": [
    {
      "clause": "text",
      "reason": "why risky",
      "severity": "High | Medium | Low",
      "suggestion": "fix recommendation"
    }
  ],
  "extractedText": "full extracted text"
}

If no legal or contractual risks are found, return an empty "risks" array.

Document:
${text}
`;

    const response = await getOpenAI().chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      temperature: 0.2,
      messages: [
        {
          role: "system",
          content:
            "You are a legal compliance AI. Always return valid raw JSON only.",
        },
        { role: "user", content: prompt },
      ],
    });

    const content = response.choices[0]?.message?.content || "";
    const cleaned = cleanJsonString(content);

    try {
      const parsed = JSON.parse(cleaned);

      return NextResponse.json({
        summary: parsed.summary || "",
        documentType: parsed.documentType || "Unknown",
        chunksAnalyzed: parsed.chunksAnalyzed || 1,
        risks: Array.isArray(parsed.risks) ? parsed.risks : [],
        extractedText: parsed.extractedText || text,
      });
    } catch {
      return NextResponse.json({
        summary: cleaned,
        documentType: "Unknown",
        chunksAnalyzed: 1,
        risks: [],
        extractedText: text,
      });
    }
  } catch (error: unknown) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Server error" },
      { status: 500 }
    );
  }
}