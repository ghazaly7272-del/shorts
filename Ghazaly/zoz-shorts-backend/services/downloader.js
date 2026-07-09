const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

const UPLOADS_DIR = path.join(__dirname, "..", "uploads");

/**
 * بيحمل فيديو من رابط (يوتيوب، تيك توك، إلخ) باستخدام yt-dlp
 * لازم yt-dlp يكون متثبت على الجهاز: pip install yt-dlp
 *
 * @param {string} url - رابط الفيديو
 * @param {string} jobId - معرّف المهمة، هيتستخدم كاسم للملف
 * @returns {Promise<string>} - المسار الكامل للفيديو المحمّل
 */
function downloadFromUrl(url, jobId) {
  return new Promise((resolve, reject) => {
    const outputTemplate = path.join(UPLOADS_DIR, `${jobId}.%(ext)s`);

    const ytdlp = spawn("yt-dlp", [
      url,
      "-f", "mp4/bestvideo+bestaudio", // نفضل mp4 لتفادي مشاكل التوافق مع ffmpeg
      "--merge-output-format", "mp4",
      "-o", outputTemplate,
      "--no-playlist",
    ]);

    let stderr = "";
    ytdlp.stderr.on("data", (data) => {
      stderr += data.toString();
    });

    ytdlp.on("error", (err) => {
      reject(new Error(`فشل تشغيل yt-dlp، تأكد إنه متثبت: ${err.message}`));
    });

    ytdlp.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(`yt-dlp فشل (code ${code}): ${stderr.slice(-500)}`));
        return;
      }
      const expectedPath = path.join(UPLOADS_DIR, `${jobId}.mp4`);
      if (fs.existsSync(expectedPath)) {
        resolve(expectedPath);
      } else {
        reject(new Error("تم التحميل لكن الملف الناتج غير موجود"));
      }
    });
  });
}

module.exports = { downloadFromUrl };
