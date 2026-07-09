const Anthropic = require("@anthropic-ai/sdk");

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

/**
 * بيدمج الـ segments في نص واحد فيه توقيتات، عشان الموديل يقدر يشاوّر
 * على أرقام دقيقة بدل ما يخمّن
 */
function buildTranscriptPrompt(segments) {
  return segments
    .map((s) => `[${s.start}s -> ${s.end}s] ${s.text}`)
    .join("\n");
}

/**
 * بيبعت الترجمة النصية الكاملة لـ Claude، وبيرجع أفضل اللحظات
 * (كل لحظة: بداية، نهاية، عنوان مقترح، وسبب اختيارها)
 *
 * @param {Array} segments - نواتج transcriber.js
 * @param {number} maxClips - أقصى عدد كليبات مطلوبة
 * @returns {Promise<Array<{start:number, end:number, title:string, reason:string}>>}
 */
async function findBestMoments(segments, maxClips = 5) {
  const transcriptText = buildTranscriptPrompt(segments);

  const systemPrompt = `أنت خبير في تحليل محتوى الفيديو واختيار أفضل اللحظات لعمل مقاطع قصيرة (Shorts) منها.
هتستلم ترجمة نصية لفيديو طويل، كل سطر فيه توقيت البداية والنهاية بالثواني.
مهمتك: اختار حتى ${maxClips} لحظات هي الأقوى والأكثر تشويقًا أو قيمة، بحيث كل لحظة مدتها بين 20 و90 ثانية.
لازم ترد بصيغة JSON فقط، من غير أي نص إضافي أو Markdown، بالشكل ده بالظبط:
[
  {"start": 12.5, "end": 45.0, "title": "عنوان قصير جذاب بالعربي", "reason": "سبب مختصر لاختيار اللحظة دي"}
]`;

  const response = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 2000,
    system: systemPrompt,
    messages: [
      {
        role: "user",
        content: `الترجمة النصية للفيديو:\n\n${transcriptText}`,
      },
    ],
  });

  const textBlock = response.content.find((b) => b.type === "text");
  if (!textBlock) {
    throw new Error("لم يرجع الموديل أي رد نصي");
  }

  let cleaned = textBlock.text.trim();
  // إزالة أي Markdown fences لو الموديل حطها رغم التعليمات
  cleaned = cleaned.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();

  let moments;
  try {
    moments = JSON.parse(cleaned);
  } catch (e) {
    throw new Error(`رد الموديل مش JSON صالح: ${cleaned.slice(0, 300)}`);
  }

  if (!Array.isArray(moments)) {
    throw new Error("رد الموديل لازم يكون قائمة (array)");
  }

  return moments;
}

module.exports = { findBestMoments };
