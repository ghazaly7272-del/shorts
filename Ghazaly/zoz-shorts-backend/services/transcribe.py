"""
سكريبت بسيط بياخد مسار فيديو/صوت وبيرجع الترجمة النصية (transcript)
مع توقيت كل جملة، كـ JSON على stdout.

الاستخدام:
    python transcribe.py <audio_path> <model_size>

يتطلب: pip install faster-whisper
"""

import sys
import json
from faster_whisper import WhisperModel


def main():
    if len(sys.argv) < 2:
        print(json.dumps({"error": "لازم تحدد مسار الملف الصوتي"}))
        sys.exit(1)

    audio_path = sys.argv[1]
    model_size = sys.argv[2] if len(sys.argv) > 2 else "small"

    # compute_type="int8" أسرع وأخف على الأجهزة العادية (CPU)
    model = WhisperModel(model_size, device="cpu", compute_type="int8")

    segments, info = model.transcribe(audio_path, language="ar", beam_size=5)

    result = {
        "language": info.language,
        "duration": info.duration,
        "segments": [
            {
                "start": round(seg.start, 2),
                "end": round(seg.end, 2),
                "text": seg.text.strip(),
            }
            for seg in segments
        ],
    }

    print(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    main()
