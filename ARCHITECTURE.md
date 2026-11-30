# MANAS prototype architecture

```mermaid
flowchart TD
  U[Participant] --> UI[React + Vite UI]
  UI --> V[Browser Speech Recognition]
  UI --> S[Browser Speech Synthesis]
  UI --> API[FastAPI REST API]
  API --> AG[Conversation adapter]
  AG -->|Optional key| G[Groq API]
  AG -->|No key / provider unavailable| FB[Deterministic demo fallback]
  API --> SK[Sankalp logic]
  API --> SV[Seva recommendation logic]
  API --> DB[(SQLite)]
  API --> GC[Global Sankalp invitation]
```

## Trust boundaries

- Browser microphone capture is initiated by an explicit user action.
- Chat messages are not stored unless the user separately opts in to saving a reflection.
- The SQLite database is local to the Docker volume in this prototype.
- Global clock content is illustrative and does not represent measured global participation.
- Groq is an optional external AI provider; do not send sensitive personal information unless the user understands and accepts that external processing.
