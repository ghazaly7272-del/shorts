const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

const OUTPUTS_DIR = path.join(__dirname, "..", "outputs");

/**
 * بيحوّل الثواني لصيغة SRT الزمنية: 00:00:12,500
 */
function toSrtTime(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.round((seconds - Math.floor(seconds)) * 1000);
  const pad = (n, len = 2) => String(n).padStart(len, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms, 3)}`;
}

/**
 * بيبني ملف .srt من segments الترجمة، بعد ما يقص الأجزاء اللي جوه
 * نطاق الكليب فقط، ويصفّر التوقيت بالنسبة لبداية الكليب
 *
 * @param {Array} segments - كل segments الفيديو الأصلي
 * @param {number} clipStart
 * @param {number} clipEnd
 * @param {string} outputSrtPath
 */
function buildSrtForClip(segments, clipStart, clipEnd, outputSrtPath) {
  const relevant = segments.filter(
    (s) => s.end > clipStart && s.start < clipEnd
  );

  const lines = relevant
    .map((s, i) => {
      const start = Math.max(0, s.start - clipStart);
      const end = Math.min(clipEnd - clipStart, s.end - clipStart);
      return `${i + 1}\n${toSrtTime(start)} --> ${toSrtTime(end)}\n${s.text}\n`;
    })
    .join("\n");

  fs.writeFileSync(outputSrtPath, lines, "utf-8");
  return outputSrtPath;
}

/**
 * بيقص كليب من الفيديو الأصلي، يحوله 9:16 (كروب من النص)، ويحرق فيه الترجمة
 *
 * @param {string} videoPath - الفيديو الأصلي
 * @param {object} moment - {start, end, title}
 * @param {string} srtPath - ملف الترجمة الخاص بالكليب
 * @param {string} clipId
 * @returns {Promise<string>} مسار الكليب النهائي
 */
function createClip(videoPath, moment, srtPath, clipId) {
  return new Promise((resolve, reject) => {
    const outputPath = path.join(OUTPUTS_DIR, `${clipId}.mp4`);
    const duration = moment.end - moment.start;

    // فلتر الفيديو:
    // 1) crop لعمل نسبة 9:16 من النص (crop=ih*9/16:ih)
    // 2) scale لتوحيد الدقة على 1080x1920
    // 3) subtitles لحرق ملف الـ srt
    const escapedSrt = srtPath.replace(/\\/g, "/").replace(/:/g, "\\:");
    const videoFilter = `crop=ih*9/16:ih,scale=1080:1920,subtitles='${escapedSrt}':force_style='FontSize=20,Alignment=2,MarginV=60'`;

    const ffmpeg = spawn("ffmpeg", [
      "-y",
      "-ss", String(moment.start),
      "-i", videoPath,
      "-t", String(duration),
      "-vf", videoFilter,
      "-c:v", "libx264",
      "-c:a", "aac",
      "-preset", "fast",
      outputPath,
    ]);

    let stderr = "";
    ffmpeg.stderr.on("data", (d) => (stderr += d.toString()));

    ffmpeg.on("error", (err) =>
      reject(new Error(`فشل تشغيل ffmpeg أثناء القص: ${err.message}`))
    );

    ffmpeg.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(`ffmpeg فشل في إنشاء الكليب: ${stderr.slice(-500)}`));
        return;
      }
      resolve(outputPath);
    });
  });
}

module.exports = { createClip, buildSrtForClip };
