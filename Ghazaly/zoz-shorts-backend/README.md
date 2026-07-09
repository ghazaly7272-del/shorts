# ZOZ.shorts Backend

الـ Backend المشترك اللي هيتستخدم من نسخة الويب ونسخة الديسكتوب.

## 🧩 المتطلبات (لازم تتثبت على جهازك الأول)

| الأداة | الأمر | ليه محتاجينها |
|--------|-------|----------------|
| Node.js | تحميل من nodejs.org | تشغيل السيرفر |
| Python 3.12 | تحميل من python.org | تشغيل الترجمة النصية |
| yt-dlp | `pip install yt-dlp` | تحميل الفيديوهات من الروابط |
| faster-whisper | `pip install faster-whisper` | تحويل الصوت لنص |
| ffmpeg | حمّله وضيفه لـ PATH | قص الفيديو، الكروب، حرق الترجمة |

⚠️ **مهم:** لو عندك Python 3.14 زي ما كان عندك قبل كده، لازم تنزل Python 3.12 بدل منه أو جنبه، لأن faster-whisper وnumpy لسه مش متوافقين مع 3.14.

## ⚙️ التثبيت

```bash
cd zoz-shorts-backend
npm install
cp .env.example .env
```

بعد كده افتح ملف `.env` وحط مفتاح الـ Anthropic API بتاعك:
```
ANTHROPIC_API_KEY=sk-ant-...
```

## ▶️ التشغيل

```bash
npm start
```

السيرفر هيشتغل على `http://localhost:3000`

## 📡 الـ API

### إنشاء مهمة جديدة (رابط فيديو)
```bash
POST /api/jobs
Content-Type: application/json

{ "url": "https://youtube.com/watch?v=..." }
```

### إنشاء مهمة جديدة (رفع ملف)
```bash
POST /api/jobs
Content-Type: multipart/form-data

video: <الملف>
```

كلاهما بيرجع:
```json
{ "jobId": "xxxx-xxxx-xxxx" }
```

### متابعة حالة المهمة
```bash
GET /api/jobs/:jobId
```

بيرجع حالة المهمة وتقدمها (`queued`, `downloading`, `transcribing`, `analyzing`, `clipping`, `done`, `failed`) وقائمة الكليبات لما تخلص.

### تحميل كليب
```bash
GET /api/jobs/:jobId/clips/:clipId/download
```

## 🗂️ خط الإنتاج (Pipeline)

1. **التحميل** — من رابط (yt-dlp) أو ملف مرفوع
2. **الترجمة النصية** — استخراج الصوت (ffmpeg) ثم تحويله لنص بتوقيتات (faster-whisper)
3. **التحليل** — إرسال النص لـ Claude لاختيار أفضل 5 لحظات
4. **القص** — لكل لحظة: قص + تحويل لـ 9:16 + حرق ترجمة عربية (ffmpeg)

## 🔜 الخطوة الجاية

بعد ما تتأكد إن الـ backend شغال صح محليًا، نقدر:
- نبني واجهة الويب فوقه (Express views أو React)
- نبني واجهة الديسكتوب (tkinter) تتكلم مع نفس الـ API لو شغّلته كسيرفر محلي، أو نستخدم نفس منطق الـ services مباشرة من Python
