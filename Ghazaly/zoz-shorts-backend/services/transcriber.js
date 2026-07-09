const { spawn } = require("child_process");
const path = require("path");

const WHISPER_MODEL = process.env.WHISPER_MODEL || "small";

/**
 * بيستخرج الصوت من الفيديو كملف wav مؤقت باستخدام ffmpeg
 * @param {string} videoPath
 * @returns {Promise<string>} مسار ملف الصوت الناتج
 */
function extractAudio(videoPath) {
  return new Promise((resolve, reject) => {
    const audioPath = videoPath.replace(path.extname(videoPath), ".wav");

    const ffmpeg = spawn("ffmpeg", [
      "-y", // استبدال أي ملف موجود بنفس الاسم
      "-i", videoPath,
      "-ar", "16000", // 16kHz هو الأنسب لـ whisper
      "-ac", "1",     // قناة صوت واحدة (mono)
      audioPath,
    ]);

    let stderr = "";
    ffmpeg.stderr.on("data", (d) => (stderr += d.toString()));

    ffmpeg.on("error", (err) =>
      reject(new Error(`فشل تشغيل ffmpeg: ${err.message}`))
    );

    ffmpeg.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(`ffmpeg فشل في استخراج الصوت: ${stderr.slice(-500)}`));
        return;
      }
      resolve(audioPath);
    });
  });
}

/**
 * بيشغل سكريبت Python (faster-whisper) وبيرجع الترجمة النصية مع التوقيتات
 * @param {string} audioPath
 * @returns {Promise<{language: string, duration: number, segments: Array}>}
 */
function runWhisper(audioPath) {
  return new Promise((resolve, reject) => {
    const scriptPath = path.join(__dirname, "transcribe.py");
    const python = spawn("python", [scriptPath, audioPath, WHISPER_MODEL]);

    let stdout = "";
    let stderr = "";

    python.stdout.on("data", (d) => (stdout += d.toString()));
    python.stderr.on("data", (d) => (stderr += d.toString()));

    python.on("error", (err) =>
      reject(new Error(`فشل تشغيل Python، تأكد إنه متثبت ومتاح في PATH: ${err.message}`))
    );

    python.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(`سكريبت الترجمة فشل: ${stderr.slice(-500)}`));
        return;
      }
      try {
        const result = JSON.parse(stdout.trim());
        if (result.error) {
          reject(new Error(result.error));
        } else {
          resolve(result);
        }
      } catch (e) {
        reject(new Error(`رد غير متوقع من سكريبت الترجمة: ${stdout.slice(-500)}`));
      }
    });
  });
}

/**
 * الدالة الرئيسية: من فيديو → ترجمة نصية كاملة مع توقيتات
 * @param {string} videoPath
 */
async function transcribeVideo(videoPath) {
  const audioPath = await extractAudio(videoPath);
  const transcript = await runWhisper(audioPath);
  return transcript;
}

module.exports = { transcribeVideo, extractAudio, runWhisper };
