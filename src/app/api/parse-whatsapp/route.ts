import { NextResponse } from "next/server";
import { KARACHI_AREAS } from "@/lib/karachi-data";

export const runtime = "nodejs";

const areaValues = KARACHI_AREAS as readonly string[];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nullableString(value: unknown, maxLength: number): value is string | null {
  return value === null || (typeof value === "string" && value.length <= maxLength);
}

function validateRecords(value: unknown): value is ParsedRecord[] {
  return Array.isArray(value) && value.length <= 50 && value.every((item) =>
    isRecord(item) &&
    Object.keys(item).length === 7 &&
    ["recipientName", "phoneNumber", "deliveryAddress", "area", "rationDetails", "quantity", "deadline"].every((key) => Object.hasOwn(item, key)) &&
    nullableString(item.recipientName, 120) &&
    nullableString(item.phoneNumber, 40) &&
    nullableString(item.deliveryAddress, 300) &&
    (item.area === null || (typeof item.area === "string" && areaValues.includes(item.area))) &&
    nullableString(item.rationDetails, 200) &&
    (item.quantity === null || (typeof item.quantity === "number" && Number.isInteger(item.quantity) && item.quantity > 0 && item.quantity <= 10000)) &&
    nullableString(item.deadline, 100)
  );
}

interface ParsedRecord {
  recipientName: string | null;
  phoneNumber: string | null;
  deliveryAddress: string | null;
  area: string | null;
  rationDetails: string | null;
  quantity: number | null;
  deadline: string | null;
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "Gemini is not configured. Add GEMINI_API_KEY to the server environment and restart the app." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const messages = isRecord(body) && typeof body.messages === "string" ? body.messages.trim() : "";
  if (!messages || messages.length > 20000) {
    return NextResponse.json({ error: "Paste a message (up to 20,000 characters) to parse." }, { status: 400 });
  }

  try {
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: `Extract only ration delivery requests explicitly present in the WhatsApp messages below. Messages may be English, Urdu, or Roman Urdu. Translate/canonicalize Karachi area names only when clearly stated. Never infer or invent name, phone, address, area, ration details, quantity, or deadline: use null for any missing or uncertain field. Return one record per distinct request. Dates must remain as written; do not guess a year.\n\nMESSAGES:\n${messages}` }] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: {
            type: "ARRAY",
            items: { type: "OBJECT", properties: {
              recipientName: { type: "STRING", nullable: true },
              phoneNumber: { type: "STRING", nullable: true },
              deliveryAddress: { type: "STRING", nullable: true },
              area: { type: "STRING", nullable: true, enum: [...KARACHI_AREAS] },
              rationDetails: { type: "STRING", nullable: true },
              quantity: { type: "INTEGER", nullable: true },
              deadline: { type: "STRING", nullable: true },
            }, required: ["recipientName", "phoneNumber", "deliveryAddress", "area", "rationDetails", "quantity", "deadline"], propertyOrdering: ["recipientName", "phoneNumber", "deliveryAddress", "area", "rationDetails", "quantity", "deadline"] },
          },
        },
      }),
      signal: AbortSignal.timeout(45000),
    });
    if (!response.ok) {
      const detail = await response.text();
      console.error("Gemini parse request failed", response.status, detail.slice(0, 500));
      return NextResponse.json({ error: "Gemini could not parse these messages. Please try again or edit the details manually." }, { status: 502 });
    }
    const result: unknown = await response.json();
    const candidateText = isRecord(result) && Array.isArray(result.candidates) && isRecord(result.candidates[0]) && isRecord(result.candidates[0].content) && Array.isArray(result.candidates[0].content.parts) && isRecord(result.candidates[0].content.parts[0]) && typeof result.candidates[0].content.parts[0].text === "string" ? result.candidates[0].content.parts[0].text : null;
    if (!candidateText) throw new Error("Gemini returned no structured content.");
    const parsed: unknown = JSON.parse(candidateText);
    if (!validateRecords(parsed)) throw new Error("Gemini output failed delivery record validation.");
    return NextResponse.json({ records: parsed });
  } catch (error) {
    console.error("WhatsApp message parsing error", error);
    return NextResponse.json({ error: "Parsing failed. Check the message and try again." }, { status: 502 });
  }
}
