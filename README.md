# MANAS — Global Conscious Living Network

**Your thoughts matter. Your intentions can inspire change.**

A local-first, voice-first prototype for a simple journey: **Recognise → Transform → Radiate → Act → Reflect**.

## Current prototype capabilities

- Responsive, brighter React interface with five distinct pillars: Sankalp Shakti, Samay Shakti, Shubh Bhavna, Global Sankalp Network, and Sankalp-to-Seva, plus Speak with MANAS and My Reflections.
- Voice-first interaction using browser speech recognition and spoken MANAS responses (Chrome/Chromium support varies); the interface does not use chat transcript windows.
- FastAPI backend with context-aware demo responses when no AI key is configured; Sankalp Shakti creates varied elevated intentions based on the user's input.
- Groq-powered multi-turn conversation using the current `openai/gpt-oss-120b` model by default, with recent turn history.
- Optional ElevenLabs neural text-to-speech with a configurable female voice; the API key stays on the backend. Browser speech synthesis remains a fallback.
- SQLite persistence for user-created Sankalps, Seva actions and explicitly consented reflections.
- Reflection deletion endpoint and UI.
- Docker Compose local startup.

## Run with Docker

1. Install Docker Desktop and start it.
2. No `.env` file or secret key is required for the prototype to start. The app launches in demo mode with contextual local responses and browser speech fallback.
3. From this directory run:

   ```bash
   docker compose up --build
   ```

4. Open [http://localhost:5173](http://localhost:5173).
5. API health check: [http://localhost:8000/api/health](http://localhost:8000/api/health).

The first frontend startup installs npm dependencies inside the container, so it may take a few minutes. Optional: to enable Groq and/or ElevenLabs, copy `.env.example` to `.env`, add your own keys, and restart the stack. Never commit `.env` to GitHub.

## Run without Docker

Backend:

```bash
cd backend
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Frontend, in another terminal:

```bash
cd frontend
npm install
npm run dev
```

## Configure Groq + neural voice (recommended)

MANAS uses two separate services:

- **Groq** understands the user's message and generates the conversational response.
- **ElevenLabs** converts MANAS's response into natural spoken audio. The browser never receives either secret API key.

### 1. Create a Groq API key

1. Open [Groq Console API Keys](https://console.groq.com/keys) and create a key.
2. Copy it once and paste it into `GROQ_API_KEY` in your local `.env` file.
3. Keep `GROQ_MODEL_ID=openai/gpt-oss-120b` unless you deliberately choose another currently supported chat model.

### 2. Create an ElevenLabs API key and select a female voice

1. Open [ElevenLabs API Keys](https://elevenlabs.io/app/settings/api-keys) and create an API key with text-to-speech permission.
2. In the ElevenLabs Voice Library, choose a warm female voice. For Indian English, audition voices that explicitly support Indian English/accent before choosing.
3. Copy that voice's ID into `ELEVENLABS_VOICE_ID`. The example uses the premade Rachel voice as a starter; it is not an Indian-English voice.
4. Paste the key into `ELEVENLABS_API_KEY`.
5. The default model is `eleven_flash_v2_5` for lower-latency conversational speech. The default voice settings are starting values; adjust after listening.

### 3. Configure the project

Copy `.env.example` to `.env` and fill in these values:

```dotenv
GROQ_API_KEY=your_groq_key_here
GROQ_MODEL_ID=openai/gpt-oss-120b
ELEVENLABS_API_KEY=your_elevenlabs_key_here
ELEVENLABS_VOICE_ID=your_selected_female_voice_id
ELEVENLABS_MODEL_ID=eleven_flash_v2_5
ELEVENLABS_STABILITY=0.48
ELEVENLABS_SIMILARITY=0.82
ELEVENLABS_STYLE=0.20
ELEVENLABS_SPEED=0.94
```

Then restart the stack so Docker loads the new environment variables:

```bash
docker compose down
docker compose up --build
```

Do not use `docker compose down -v`; that would remove the local data volume. Check [http://localhost:8000/api/health](http://localhost:8000/api/health): `ai_provider` should be `groq` and `tts_provider` should be `elevenlabs`.

**Important:** Groq and ElevenLabs have separate accounts, API keys, usage limits and billing. We cannot insert keys on your behalf. Do not paste keys into chat or commit `.env` to GitHub. If ElevenLabs is not configured or unavailable, the frontend falls back to the device's browser voice; this fallback will sound different and less natural. If Groq is configured but its request fails, MANAS shows an API error rather than silently pretending a demo response came from the model.

## Privacy and prototype limitations

- Voice transcripts are not persisted by default. A reflection is stored only after explicit consent.
- A reflection is stored only after the user explicitly checks consent and selects Save reflection.
- The current prototype is single-user/local-first and is not ready for multi-user public deployment.
- Global Sankalp Clock is an invitation/illustration, not a live participant counter or measurement of thoughts.
- No therapy, diagnosis, or mental-health treatment is offered.
- Demo-mode replies are deterministic application logic, not an LLM. Configure Groq for live conversational responses.

## Five-pillar experience

- **Sankalp Shakti:** user shares a thought; MANAS returns a more elevated, constructive Sankalp. Groq is used when configured; otherwise contextual local fallback logic is used.
- **Samay Shakti:** a guided one-minute mindful pause.
- **Shubh Bhavna:** voice-led reflection to explore goodwill and compassionate perspectives.
- **Global Sankalp Network:** an hourly elevated thought with listen, share and personal participation actions. Hourly messages are invitations, not evidence of live global participation.
- **Sankalp-to-Seva:** unchanged action recommendation and completion flow.

## Architecture

```text
React + Vite
  ├── Browser Speech Recognition
  └── FastAPI REST API
        ├── Groq Chat Completions (conversation + short-term context)
        ├── ElevenLabs neural text-to-speech (optional browser voice fallback)
        ├── Sankalp and Seva application logic
        └── SQLite (local persistence)
```

## Before competition submission

- Run a clean Docker build on a second machine/profile.
- Test microphone permission and speech output in Chrome.
- Test blank-key demo mode and configured Groq mode separately.
- Review and strengthen input validation, privacy UX, and error states.
- Add architecture and product screenshots to the final pitch deck.
- Record a short end-to-end demo; label all illustrative data clearly.

## Speak with MANAS voice experience

The Speak with MANAS screen now includes an opening welcome reflection that is shown on screen and attempted as spoken audio whenever the screen is entered. Browser autoplay restrictions may prevent speech until the visitor interacts with the page; use **Hear welcome** in that case. Voice output prefers English voices whose browser metadata suggests a female voice, then falls back to an Indian-English or other English voice available on the device. Voice availability and gender labels vary by operating system and browser.

The voice screen includes mute/unmute and welcome replay controls. A short in-memory conversation history is sent with each turn so Groq can maintain continuity. Neural audio is generated by the backend TTS endpoint. When no AI provider is configured, the demo fallback uses input-sensitive responses rather than one universal repeated response; it remains a limited demo and is not equivalent to an LLM conversation.
