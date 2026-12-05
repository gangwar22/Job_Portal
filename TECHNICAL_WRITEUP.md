# Rozgar AI & RAG Technical Write-Up

## 1. Architecture Overview

**Ask Rozgar** answers worker and recruiter questions using a **user-isolated Retrieval-Augmented Generation (RAG)** pipeline separated cleanly from public geospatial job discovery:

1. **Private User Knowledge Base (`chunks` collection):**
   - Automatically indexed whenever an `Application`, `Job`, `Rating`, or `User` profile is created or updated.
   - Each chunk stores `userId`, `sourceType` (`application`, `rating`, `job_history`, `profile`), `sourceId`, human-readable `text`, `metadata`, and the dense `embedding` vector.
2. **Public Marketplace Records (`jobs` collection):**
   - Nearby open jobs are **never** mixed into private user chunks. Instead, when the user asks about nearby or available jobs, the pipeline runs a `2dsphere` `$geoNear` query on `status: 'Open'` jobs within 5–10 km.

---

## 2. Embedding Model Choice

- **Primary Cloud Model:** Google Gemini `text-embedding-004` (768 dimensions) — fast, low-cost, strong multilingual/Hinglish semantic alignment, and seamless integration alongside Gemini Flash.
- **Alternative Cloud Model:** OpenAI `text-embedding-3-small` (1536 dimensions) via `AI_PROVIDER=openai`.
- **Offline / Deterministic Fallback:** A normalized 256-dimensional semantic feature + character trigram + domain synonym embedding (`local-semantic-256`) ensures full offline testability and resilience if external API keys are absent.

---

## 3. Vector Database & User Isolation

- **Database:** MongoDB Atlas Vector Search (`$vectorSearch`) on the `chunks` collection (`backend/src/models/Chunk.js`).
- **Mandatory Security Filter:** Every vector query injects `filter: { userId: req.user._id }`, where `req.user._id` is decoded exclusively from the verified JWT access token (`req.body.userId` is never accepted).
- **Local/Test Fallback:** When running against local MongoDB or `mongodb-memory-server` (where `$vectorSearch` is unavailable), `ragService.js` queries `Chunk.find({ userId: req.user._id })` and computes exact cosine similarity in-process while preserving strict user isolation.

---

## 4. Selected `top-k` Value & Hybrid Reranking

- **Initial Retrieval (`RAG_TOP_K = 8`):**
  - Retrieving `k = 8` candidate chunks captures sufficient recall for workers with multiple applications, completed jobs, and reviews without pulling noisy unrelated history.
- **Hybrid Reranking (`RAG_FINAL_TOP_K = 4`):**
  - The 8 candidates are reranked using a weighted score:
    - **65%** vector cosine similarity (`vectorScore`)
    - **25%** lexical token overlap with the query
    - **10–25%** intent-alignment boost (e.g., boosting `rating`/`profile` chunks for rating questions, `Shortlisted` status chunks for shortlist queries, and `Completed` status chunks for completed-job/compensation queries).
  - Keeping the **top 4** reranked chunks keeps the LLM context concise, prevents prompt bloat, and reduces hallucination risk.

---

## 5. LLM & Voice Pipeline

- **LLM:** `gemini-2.0-flash` (or `gpt-4o-mini`) configured at low temperature (`0.2`) and `maxOutputTokens: 180` with a strict grounding system prompt:
  - Answer in **1–3 short sentences** optimized for spoken audio.
  - Never fabricate jobs, salaries, ratings, or statuses outside the retrieved context.
  - Return a clear fallback response when no relevant user records exist.
- **Voice Input & Output (`speech-to-speech`):**
  - **STT:** Browser Web Speech API via `useSpeechToText` with live interim captions and microphone permission error handling.
  - **TTS:** Piper Neural TTS (`en_US-hfc_female-medium`) powered by ONNX Runtime Web (`useTextToSpeech`) with automatic fallback to browser `window.speechSynthesis`.
- **Observability (`RAG Debug Dashboard`):**
  - Every turn logs retrieved chunks, `vectorScore`, `rerankScore`, nearby public jobs matched, provider/model, latency, and fallback status to the `Conversation` collection, inspectable via `GET /api/ai/debug/:conversationId` (also strictly `userId`-filtered).
