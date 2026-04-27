"""
Medical Voice AI Assistant  —  Ultra-Low Latency Edition
=========================================================
3-thread parallel pipeline:

  Thread 1 │ Mic records audio continuously
  Thread 2 │ Rolling STT: transcribes every 1.5s of speech IN PARALLEL
  Thread 3 │ GPT pre-warms with partial transcript WHILE patient still speaks

Timeline:
  Patient: "I have a bad headache [still speaking...]  and fever since yesterday"
  STT T+1s: "I have a bad headache"  ──► GPT starts thinking NOW
  STT T+2s: "and fever since yesterday" ──► GPT gets updated context
  Silence : final transcript sent ──► GPT already mostly done → instant reply
"""

import os
import io
import json
import queue
import wave
import time
import logging
import tempfile
import threading
from datetime import datetime
from pathlib import Path

import pyaudio
import numpy as np
import speech_recognition as sr
from gtts import gTTS
import pygame
from openai import OpenAI

# ─── Logging ─────────────────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[
        logging.FileHandler("medical_voice_ai.log"),
        logging.StreamHandler(),
    ],
)
log = logging.getLogger(__name__)


# ─── Configuration ────────────────────────────────────────────────────────────
class Config:
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY")
    MODEL: str = "gpt-4o"

    SAMPLE_RATE: int = 16_000
    CHANNELS: int = 1
    CHUNK: int = 1_024
    FORMAT: int = pyaudio.paInt16
    SILENCE_THRESHOLD: int = 500
    SILENCE_DURATION: float = 0.8       # seconds of quiet = end of speech
    MAX_RECORD_SECONDS: int = 60

    # How often to send partial audio to STT while patient is speaking
    PARTIAL_STT_INTERVAL: float = 1.5   # seconds

    LOG_DIR: str = "session_logs"
    LANGUAGE: str = "en"

    SYSTEM_PROMPT: str = """You are a compassionate, professional AI medical assistant 
working inside a healthcare facility. Your role is to:
1. Listen carefully to the patient concerns.
2. Ask relevant follow-up questions to understand symptoms.
3. Provide general health information and guidance (NOT diagnosis).
4. Advise the patient when to seek immediate emergency help.
5. Be warm, calm, and reassuring at all times.
6. Keep responses concise — this is a voice conversation, avoid long lists.
7. Always remind the patient that a licensed physician should make all medical decisions.

IMPORTANT: You are NOT a replacement for a real doctor. Always recommend consulting 
a healthcare professional for any serious concern. In emergencies, direct the patient 
to call emergency services immediately.

Speak naturally as if talking — no markdown or bullet points.
Keep responses under 100 words unless asked for more detail."""

    # Prompt suffix used during partial/warmup GPT calls
    WARMUP_SUFFIX: str = (
        " [NOTE: The patient is still speaking. This is a partial transcript. "
        "Start formulating a response but do NOT reply yet — wait for the complete message.]"
    )


# ─── Audio Manager ────────────────────────────────────────────────────────────
class AudioManager:
    def __init__(self, config: Config):
        self.cfg = config
        self.pa = pyaudio.PyAudio()
        pygame.mixer.init()

    def _rms(self, data: bytes) -> float:
        samples = np.frombuffer(data, dtype=np.int16).astype(np.float32)
        return float(np.sqrt(np.mean(samples ** 2))) if len(samples) else 0.0

    def pcm_to_wav(self, pcm: bytes) -> bytes:
        buf = io.BytesIO()
        with wave.open(buf, "wb") as wf:
            wf.setnchannels(self.cfg.CHANNELS)
            wf.setsampwidth(self.pa.get_sample_size(self.cfg.FORMAT))
            wf.setframerate(self.cfg.SAMPLE_RATE)
            wf.writeframes(pcm)
        return buf.getvalue()

    def speak(self, text: str) -> None:
        try:
            tts = gTTS(text=text, lang=self.cfg.LANGUAGE, slow=False)
            with tempfile.NamedTemporaryFile(suffix=".mp3", delete=False) as tmp:
                tts.save(tmp.name)
                tmp_path = tmp.name
            while pygame.mixer.music.get_busy():
                time.sleep(0.05)
            pygame.mixer.music.load(tmp_path)
            pygame.mixer.music.play()
            while pygame.mixer.music.get_busy():
                time.sleep(0.05)
            pygame.mixer.music.unload()
            os.remove(tmp_path)
        except Exception as exc:
            log.error("TTS error: %s", exc)
            print(f"[TTS failed] AI said: {text}")

    def cleanup(self):
        self.pa.terminate()
        pygame.mixer.quit()


# ─── Transcriber ─────────────────────────────────────────────────────────────
class Transcriber:
    def __init__(self):
        self.recognizer = sr.Recognizer()
        self.recognizer.energy_threshold = 300
        self.recognizer.dynamic_energy_threshold = True

    def transcribe(self, wav_bytes: bytes) -> str | None:
        try:
            with sr.AudioFile(io.BytesIO(wav_bytes)) as src:
                audio = self.recognizer.record(src)
            return self.recognizer.recognize_google(audio)
        except sr.UnknownValueError:
            return None
        except Exception as exc:
            log.error("STT error: %s", exc)
            return None


# ─── Parallel Listener ────────────────────────────────────────────────────────
class ParallelListener:
    """
    Records mic audio on one thread.
    Every PARTIAL_STT_INTERVAL seconds it transcribes accumulated audio
    and puts the partial text into partial_queue so GPT can pre-warm.
    When silence is detected, puts the FINAL transcript into final_queue.
    """

    PARTIAL = "partial"
    FINAL   = "final"
    EMPTY   = "empty"

    def __init__(self, config: Config, audio: AudioManager, stt: Transcriber):
        self.cfg = config
        self.audio = audio
        self.stt = stt
        self.partial_queue: queue.Queue = queue.Queue()
        self.final_queue:   queue.Queue = queue.Queue()

    def listen(self) -> None:
        t = threading.Thread(target=self._record_loop, daemon=True)
        t.start()

    def _record_loop(self):
        stream = self.audio.pa.open(
            format=self.cfg.FORMAT,
            channels=self.cfg.CHANNELS,
            rate=self.cfg.SAMPLE_RATE,
            input=True,
            frames_per_buffer=self.cfg.CHUNK,
        )

        all_frames: list[bytes] = []
        silent_chunks = 0
        speaking_started = False
        last_partial_time = time.time()

        chunks_per_second = self.cfg.SAMPLE_RATE / self.cfg.CHUNK
        silence_chunks_needed = int(self.cfg.SILENCE_DURATION * chunks_per_second)
        max_chunks = int(self.cfg.MAX_RECORD_SECONDS * chunks_per_second)

        print("\n🎙️  Listening… (speak now)")

        try:
            for _ in range(max_chunks):
                data = stream.read(self.cfg.CHUNK, exception_on_overflow=False)
                all_frames.append(data)
                rms = self.audio._rms(data)

                if rms > self.cfg.SILENCE_THRESHOLD:
                    speaking_started = True
                    silent_chunks = 0
                else:
                    if speaking_started:
                        silent_chunks += 1
                    if silent_chunks >= silence_chunks_needed:
                        break

                # ── Emit partial transcript every PARTIAL_STT_INTERVAL ──────
                now = time.time()
                if (
                    speaking_started
                    and (now - last_partial_time) >= self.cfg.PARTIAL_STT_INTERVAL
                ):
                    last_partial_time = now
                    frames_snapshot = list(all_frames)
                    threading.Thread(
                        target=self._emit_partial,
                        args=(frames_snapshot,),
                        daemon=True,
                    ).start()

        except Exception as exc:
            log.error("Record loop error: %s", exc)
        finally:
            stream.stop_stream()
            stream.close()

        if not speaking_started:
            self.final_queue.put((self.EMPTY, None))
            return

        wav = self.audio.pcm_to_wav(b"".join(all_frames))
        final_text = self.stt.transcribe(wav)
        self.final_queue.put((self.FINAL, final_text))
        log.info("Final transcript: %s", final_text)

    def _emit_partial(self, frames: list[bytes]):
        wav = self.audio.pcm_to_wav(b"".join(frames))
        text = self.stt.transcribe(wav)
        if text:
            log.info("Partial transcript: %s", text)
            self.partial_queue.put((self.PARTIAL, text))


# ─── Medical AI ───────────────────────────────────────────────────────────────
class MedicalAI:
    """
    Two-phase GPT strategy:
      Phase 1 (warmup)  — called with PARTIAL transcript mid-speech.
                          GPT starts computing. Result is DISCARDED.
      Phase 2 (final)   — called with COMPLETE transcript after silence.
                          GPT already has context → faster first token.
    """

    SENTENCE_ENDS = {'.', '?', '!'}

    def __init__(self, config: Config):
        self.cfg = config
        self.client = OpenAI(api_key=config.OPENAI_API_KEY)
        self.history: list[dict] = []
        self._cancel_warmup = threading.Event()

    def warmup(self, partial_text: str) -> None:
        """Fire a background GPT call with partial text to pre-warm context."""
        self._cancel_warmup.set()
        self._cancel_warmup = threading.Event()
        cancel = self._cancel_warmup

        def _run():
            try:
                stream = self.client.chat.completions.create(
                    model=self.cfg.MODEL,
                    max_tokens=5,
                    stream=True,
                    messages=[
                        {"role": "system", "content": self.cfg.SYSTEM_PROMPT},
                        *self.history,
                        {
                            "role": "user",
                            "content": partial_text + self.cfg.WARMUP_SUFFIX,
                        },
                    ],
                )
                for chunk in stream:
                    if cancel.is_set():
                        stream.close()
                        break
            except Exception as exc:
                log.debug("Warmup ended: %s", exc)

        threading.Thread(target=_run, daemon=True).start()
        log.info("GPT warmup fired for: %s", partial_text[:60])

    def stream_respond(self, final_text: str):
        """Cancel warmup, send final transcript, yield sentences as they stream."""
        self._cancel_warmup.set()
        self.history.append({"role": "user", "content": final_text})

        try:
            stream = self.client.chat.completions.create(
                model=self.cfg.MODEL,
                max_tokens=300,
                stream=True,
                messages=[
                    {"role": "system", "content": self.cfg.SYSTEM_PROMPT},
                    *self.history,
                ],
            )

            buffer = ""
            full_response = ""

            for chunk in stream:
                delta = chunk.choices[0].delta.content
                if delta is None:
                    continue
                buffer += delta
                full_response += delta

                while True:
                    indices = [buffer.find(p) for p in self.SENTENCE_ENDS if p in buffer]
                    if not indices:
                        break
                    cut = min(indices) + 1
                    sentence = buffer[:cut].strip()
                    buffer = buffer[cut:].strip()
                    if sentence:
                        yield sentence

            if buffer.strip():
                yield buffer.strip()
                full_response += buffer

            self.history.append({"role": "assistant", "content": full_response.strip()})
            log.info("Full AI response: %s", full_response.strip())

        except Exception as exc:
            log.error("OpenAI stream error: %s", exc)
            yield "I'm sorry, I'm having a technical issue. Please contact a staff member."

    def reset(self):
        self.history.clear()


# ─── Session Logger ───────────────────────────────────────────────────────────
class SessionLogger:
    def __init__(self, log_dir: str):
        self.log_dir = Path(log_dir)
        self.log_dir.mkdir(parents=True, exist_ok=True)
        self.session_id = datetime.now().strftime("%Y%m%d_%H%M%S")
        self.exchanges: list[dict] = []

    def record(self, patient: str, ai: str):
        self.exchanges.append({
            "timestamp": datetime.now().isoformat(),
            "patient": patient,
            "ai": ai,
        })

    def save(self):
        path = self.log_dir / f"session_{self.session_id}.json"
        with open(path, "w") as f:
            json.dump({"session_id": self.session_id, "exchanges": self.exchanges}, f, indent=2)
        log.info("Session saved → %s", path)
        return path


# ─── Main Application ─────────────────────────────────────────────────────────
class MedicalVoiceAssistant:
    def __init__(self):
        self.cfg = Config()
        if not self.cfg.OPENAI_API_KEY:
            raise EnvironmentError(
                "OPENAI_API_KEY not set.\nRun: export OPENAI_API_KEY='sk-...'"
            )
        self.audio  = AudioManager(self.cfg)
        self.stt    = Transcriber()
        self.ai     = MedicalAI(self.cfg)
        self.logger = SessionLogger(self.cfg.LOG_DIR)

    def _greet(self):
        msg = (
            "Hello, I'm your AI medical assistant. "
            "I'm here to help with any health concerns you have today. "
            "Please speak clearly and tell me what's bothering you."
        )
        print(f"\n🤖 AI: {msg}\n")
        self.audio.speak(msg)

    def _farewell(self):
        msg = (
            "Thank you for speaking with me today. "
            "Please remember to follow up with your doctor. "
            "Take care and feel better soon."
        )
        print(f"\n🤖 AI: {msg}\n")
        self.audio.speak(msg)
        path = self.logger.save()
        print(f"📋 Session saved: {path}")

    def run(self):
        print("\n" + "=" * 60)
        print("   🏥  MEDICAL VOICE AI  —  Ultra-Low Latency")
        print("=" * 60)
        print("Press Ctrl+C to end the session.\n")
        self._greet()

        try:
            while True:
                # Start mic recording + rolling STT in background
                listener = ParallelListener(self.cfg, self.audio, self.stt)
                listener.listen()

                last_partial = ""

                # Drain partial queue in real-time while waiting for silence
                while True:
                    # Non-blocking: pick up any fresh partial transcripts
                    try:
                        kind, text = listener.partial_queue.get_nowait()
                        if kind == ParallelListener.PARTIAL and text != last_partial:
                            last_partial = text
                            print(f"   ⚡ [still speaking] {text}")
                            self.ai.warmup(text)   # GPT thinks NOW
                    except queue.Empty:
                        pass

                    # Check if recording is done (0.05s poll)
                    try:
                        kind, final_text = listener.final_queue.get(timeout=0.05)
                        break
                    except queue.Empty:
                        continue

                if kind == ParallelListener.EMPTY or not final_text:
                    msg = "I'm sorry, I didn't catch that. Could you please repeat?"
                    print(f"🤖 AI: {msg}")
                    self.audio.speak(msg)
                    continue

                print(f"\n👤 Patient: {final_text}")

                if any(w in final_text.lower() for w in ["goodbye", "bye", "exit", "quit", "end session"]):
                    break

                # GPT was already warming up — stream final response immediately
                print("🤖 AI: ", end="", flush=True)
                full_reply = ""

                for sentence in self.ai.stream_respond(final_text):
                    print(sentence, end=" ", flush=True)
                    full_reply += sentence + " "
                    self.audio.speak(sentence)

                print()
                self.logger.record(final_text, full_reply.strip())

        except KeyboardInterrupt:
            print("\n\n🛑 Session ended by staff.")
        finally:
            self._farewell()
            self.audio.cleanup()


# ─── Entry Point ──────────────────────────────────────────────────────────────
if __name__ == "__main__":
    assistant = MedicalVoiceAssistant()
    assistant.run()
