const express = require("express");
const multer = require("multer");
const { v4: uuidv4 } = require("uuid");
const path = require("path");
const fs = require("fs");

const { createJob, getJob, updateJob } = require("../jobs/jobStore");
const { downloadFromUrl } = require("../services/downloader");
const { transcribeVideo } = require("../services/transcriber");
const { findBestMoments } = require("../services/analyzer");
const { createClip, buildSrtForClip } = require("../services/clipper");

const router = express.Router();

const UPLOADS_DIR = path.join(__dirname, "..", "uploads");
const OUTPUTS_DIR = path.join(__dirname, "..", "outputs");

const upload = multer({ dest: UPLOADS_DIR });

/**
 * POST /api/jobs
 * بيستقبل إما رابط فيديو (body.url) أو ملف مرفوع (file)
 * بيرجع jobId فورًا، والمعالجة بتكمل في الخلفية
 */
router.post("/jobs", upload.single("video"), async (req, res) => {
  const jobId = uuidv4();
  const { url } = req.body;

  if (!url && !req.file) {
    return res.status(400).json({ error: "لازم تبعت رابط فيديو أو ترفع ملف" });
  }

  createJob(jobId);
  res.status(202).json({ jobId });

  // تشغيل الـ pipeline في الخلفية من غير ما نستنى الـ response
  runPipeline(jobId, { url, filePath: req.file?.path }).catch((err) => {
    updateJob(jobId, {
      status: "failed",
      error: err.message,
      message: "حصل خطأ أثناء المعالجة",
    });
  });
});

/**
 * GET /api/jobs/:id
 * بيرجع حالة المهمة الحالية
 */
router.get("/jobs/:id", (req, res) => {
  const job = getJob(req.params.id);
  if (!job) return res.status(404).json({ error: "المهمة غير موجودة" });
  res.json(job);
});

/**
 * GET /api/jobs/:id/clips/:clipId/download
 * بيحمّل كليب ناتج
 */
router.get("/jobs/:id/clips/:clipId/download", (req, res) => {
  const clipPath = path.join(OUTPUTS_DIR, `${req.params.clipId}.mp4`);
  if (!fs.existsSync(clipPath)) {
    return res.status(404).json({ error: "الكليب غير موجود" });
  }
  res.download(clipPath);
});

/**
 * خط الإنتاج الكامل: تحميل -> ترجمة نصية -> تحليل -> قص كل كليب
 */
async function runPipeline(jobId, { url, filePath }) {
  // 1) الحصول على الفيديو
  updateJob(jobId, { status: "downloading", progress: 10, message: "جاري تحميل الفيديو" });
  const videoPath = url ? await downloadFromUrl(url, jobId) : filePath;

  // 2) تحويل الصوت لنص
  updateJob(jobId, { status: "transcribing", progress: 30, message: "جاري تفريغ الصوت لنص" });
  const transcript = await transcribeVideo(videoPath);

  // 3) تحليل النص واختيار أفضل اللحظات
  updateJob(jobId, { status: "analyzing", progress: 55, message: "الذكاء الاصطناعي بيختار أفضل اللحظات" });
  const moments = await findBestMoments(transcript.segments, 5);

  if (!moments.length) {
    updateJob(jobId, {
      status: "failed",
      error: "لم يتم العثور على لحظات مناسبة",
      message: "فشلت المعالجة",
    });
    return;
  }

  // 4) قص كل لحظة لكليب مستقل
  updateJob(jobId, { status: "clipping", progress: 75, message: "جاري قص الكليبات" });

  const clips = [];
  for (let i = 0; i < moments.length; i++) {
    const moment = moments[i];
    const clipId = `${jobId}-${i}`;
    const srtPath = path.join(OUTPUTS_DIR, `${clipId}.srt`);

    buildSrtForClip(transcript.segments, moment.start, moment.end, srtPath);
    await createClip(videoPath, moment, srtPath, clipId);

    clips.push({
      clipId,
      title: moment.title,
      reason: moment.reason,
      start: moment.start,
      end: moment.end,
      downloadUrl: `/api/jobs/${jobId}/clips/${clipId}/download`,
    });

    updateJob(jobId, {
      progress: 75 + Math.round(((i + 1) / moments.length) * 20),
      clips,
    });
  }

  // 5) خلاص
  updateJob(jobId, {
    status: "done",
    progress: 100,
    message: "تم إنشاء الكليبات بنجاح",
    clips,
  });
}

module.exports = router;
