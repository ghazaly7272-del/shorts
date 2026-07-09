const fs = require("fs");
const path = require("path");

const JOBS_DIR = __dirname;

/**
 * كل Job بيتخزن كملف JSON مستقل باسم الـ id بتاعه
 * الشكل: { id, status, progress, message, createdAt, clips, error }
 */

function jobPath(id) {
  return path.join(JOBS_DIR, `${id}.json`);
}

function createJob(id, initialData = {}) {
  const job = {
    id,
    status: "queued", // queued -> downloading -> transcribing -> analyzing -> clipping -> done -> failed
    progress: 0,
    message: "الطلب في قائمة الانتظار",
    createdAt: new Date().toISOString(),
    clips: [],
    error: null,
    ...initialData,
  };
  fs.writeFileSync(jobPath(id), JSON.stringify(job, null, 2));
  return job;
}

function getJob(id) {
  const file = jobPath(id);
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf-8"));
}

function updateJob(id, updates) {
  const job = getJob(id);
  if (!job) throw new Error(`Job ${id} not found`);
  const updated = { ...job, ...updates };
  fs.writeFileSync(jobPath(id), JSON.stringify(updated, null, 2));
  return updated;
}

module.exports = { createJob, getJob, updateJob };
