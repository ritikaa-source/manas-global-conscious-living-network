# MANAS --- Global Conscious Living Network

**Your thoughts matter. Your intentions can inspire change.**

MANAS is a local-first, voice-first conscious-living companion that
helps people express their thoughts, pause, cultivate goodwill, connect
through shared positive intentions, and turn intentions into meaningful
actions.

**The MANAS journey:**\
**Recognise → Pause → Radiate → Connect → Act**

## What MANAS offers

MANAS brings together five connected pillars:

1.  **Sankalp Shakti** --- Reflect on a thought and create a more
    elevated, constructive intention.
2.  **Samay Shakti** --- Take a guided one-minute mindful pause and
    become more aware of the present moment.
3.  **Shubh Bhawna** --- Explore goodwill, positive feelings, and
    compassionate perspectives, including in challenging situations.
4.  **Global Sankalp Network** --- Engage with an hourly elevated
    thought and use personal listen, share, and participation actions.
    These are invitations to collective goodwill, not a live participant
    counter.
5.  **Sankalp-to-Seva** --- Turn positive intentions into practical
    actions and track their completion.

## Key features

-   **Speak with MANAS:** Express thoughts using voice and receive
    responses as text and spoken audio.
-   **Context-aware responses:** The application provides local demo
    responses when an AI API key is not configured. Groq can be enabled
    for live conversational responses.
-   **Voice options:** Browser speech synthesis is available as a
    fallback. Optional ElevenLabs integration provides neural
    text-to-speech.
-   **My Reflections:** Save reflections only after explicitly giving
    consent, and delete saved reflections through the application.
-   **Sankalp and Seva:** Create positive intentions and meaningful
    actions.
-   **Local-first prototype:** Run the application locally using Docker
    Compose, without requiring paid AI or voice API keys.

## Run with Docker

### Prerequisites

-   Docker Desktop installed and running.

### Start the application

From the project root directory, run:

``` bash
docker compose up --build
```

Then open:

-   **MANAS frontend:** http://localhost:5173
-   **API health check:** http://localhost:8000/api/health

The first startup may take a few minutes while the frontend container
installs its dependencies.

No `.env` file or API key is required for the basic prototype. Without
external API configuration, MANAS runs in demo mode and uses
browser-based speech output.

To stop the application:

``` bash
docker compose down
```

Do not use `docker compose down -v` if you want to preserve the local
data volume.

## Optional AI and neural voice configuration

MANAS can run without external API keys. To enable the optional
integrations:

-   **Groq** generates conversational responses.
-   **ElevenLabs** generates neural spoken audio.

1.  Copy `.env.example` to `.env`.
2.  Add your own Groq and/or ElevenLabs credentials.
3.  Restart the application:

``` bash
docker compose down
docker compose up --build
```

Keep `.env` private. Never commit API keys or other secrets to GitHub.
The browser does not need access to these secret keys.

If ElevenLabs is not configured or unavailable, the application can fall
back to browser speech synthesis. If Groq is not configured, the
application uses its local demo-response logic.

## Run without Docker

### Backend

``` bash
cd backend
python -m venv .venv
```

On Windows:

``` bash
.venv\Scripts\activate
```

On macOS/Linux:

``` bash
source .venv/bin/activate
```

Install dependencies and start the API:

``` bash
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### Frontend

Open another terminal:

``` bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

## Technology stack

-   **Frontend:** React and Vite
-   **Backend:** Python and FastAPI
-   **Database:** SQLite
-   **Voice input:** Browser speech recognition
-   **Voice output:** Browser speech synthesis, with optional ElevenLabs
    neural text-to-speech
-   **AI responses:** Local demo-response logic, with optional Groq
    integration
-   **Local environment:** Docker Compose

## High-level architecture

``` text
React + Vite
    |
    |-- Browser speech recognition
    |-- Browser speech synthesis (fallback)
    |
    v
FastAPI REST API
    |
    |-- Response generation
    |      |-- Local demo-response logic
    |      |-- Optional Groq integration
    |
    |-- Optional ElevenLabs text-to-speech
    |
    |-- Sankalp and Seva application logic
    |
    v
SQLite
    |-- Sankalps
    |-- Seva actions
    |-- Consent-based reflections
```

## Privacy and responsible use

-   Voice transcripts are not persisted by default.
-   A reflection is saved only when the user explicitly provides consent
    and selects **Save reflection**.
-   Saved reflections can be deleted through the application.
-   The current prototype is designed for local, single-user use and is
    not ready for multi-user public deployment.
-   The Global Sankalp Network presents shared-intention activities; it
    does not measure thoughts or represent a live global participant
    count.
-   MANAS is a conscious-living and reflection companion. It does not
    provide therapy, diagnosis, or mental-health treatment.

## Project status

MANAS is a working prototype demonstrating a voice-first experience for
conscious reflection and positive action. The basic application can be
started locally without paid AI or voice API configuration. Optional
integrations can be configured for enhanced conversational responses and
neural voice output.

------------------------------------------------------------------------

**Pause. Express. Transform. Contribute.**
