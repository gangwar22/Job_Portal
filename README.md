# Rozgar – AI-Powered Local Job Marketplace

**Rozgar** is a full-stack MERN + AI Voice Assistant web application that connects blue-collar and informal workers (cooks, drivers, cleaners, security guards, helpers, etc.) with nearby local recruiters, shops, families, and contractors.

- **Zero Resumes, Zero Emails:** Workers register and log in using only their 10-digit Indian mobile number and OTP.
- **Location-Based Job Matching:** GeoJSON + MongoDB `2dsphere` geospatial queries match workers to open jobs within a 5 km (default) to 10 km (max) radius, with manual area fallback if GPS is unavailable.
- **Two-Way Trust Ratings:** After a job is marked `Completed`, both recruiters and workers can rate each other (1–5 stars + feedback comment).
- **Ask Rozgar Voice Assistant:** Uses `speech-to-speech` (Web Speech STT + Piper neural TTS via ONNX Runtime Web) backed by a user-isolated **RAG pipeline** with hybrid reranking and a **RAG Debug Dashboard**.

---

## Project Structure

```text
Job_Portal/
├── backend/
│   ├── src/
│   │   ├── config/          # Environment & MongoDB connection
│   │   ├── middleware/      # JWT auth, role checks, rate limiters, error handler
│   │   ├── models/          # User, Job, Application, Rating, Chunk, Conversation, OtpSession, RefreshToken
│   │   ├── routes/          # auth, users, jobs, applications, ratings, ai
│   │   ├── seed/            # Sample Indian marketplace seed script
│   │   ├── services/        # OTP, embeddings, LLM, RAG indexing & retrieval
│   │   ├── utils/           # Validators & geo helpers
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/               # End-to-end Vitest + Supertest acceptance tests
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/      # Navbar, JobCard, LocationPickerMap, RatingModal, StarRating
│   │   ├── context/         # AuthContext, LocationContext
│   │   ├── pages/           # All 16 screens (Landing, Auth, Dashboards, Jobs, Applications, Ratings, Assistant, RAG Debug)
│   │   ├── services/        # Axios instance with automatic JWT refresh
│   │   └── utils/           # Categories, Indian area fallbacks, EN/HI translations
│   ├── vercel.json
│   └── .env.example
├── TECHNICAL_WRITEUP.md     # Embedding model, vector DB, LLM, and top-k architecture write-up
└── README.md
```

---

## Local Setup Instructions

### 1. Prerequisites
- Node.js `v20+` (tested on `v22.19.0`)
- MongoDB Atlas cluster (or local MongoDB instance)

### 2. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env`:
- Set `MONGODB_URI` to your MongoDB Atlas connection string.
- Set strong random strings for `JWT_SECRET` and `JWT_REFRESH_SECRET`.
- For development OTP testing, keep `OTP_PROVIDER=demo` (OTP is logged to console and returned as `demoOtp` in non-production mode). For production SMS, configure `OTP_PROVIDER=twilio` or `msg91`.
- Configure `GEMINI_API_KEY` (or `OPENAI_API_KEY`) for cloud LLM + embeddings. If omitted, Rozgar runs with its local semantic 256-dim embedding and grounded extractive fallback so every endpoint works without external keys.

Seed sample users, nearby jobs, applications, ratings, and RAG vector chunks:
```bash
npm run seed
```

Start the backend API server:
```bash
npm run dev
```

### 3. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
```

Start the Vite dev server:
```bash
npm run dev
```

Open `http://localhost:5173`.

### 4. Running Automated Tests

```bash
cd backend
npm test
```

The test suite runs against an isolated in-memory MongoDB (`mongodb-memory-server`) and verifies OTP authentication, role permissions, geospatial radius filtering, closed job exclusion, duplicate application/rating rejection, two-way ratings, RAG user isolation, and debug inspection.

---

## MongoDB Atlas Vector Search Index Setup

To enable native `$vectorSearch` in MongoDB Atlas:
1. Set `VECTOR_SEARCH_ENABLED=true` in `backend/.env`.
2. In MongoDB Atlas -> **Atlas Search** -> **Create Search Index** -> **JSON Editor** on the `chunks` collection (`chunk_vector_index`):

```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 768,
      "similarity": "cosine"
    },
    {
      "type": "filter",
      "path": "userId"
    }
  ]
}
```
*(Use `numDimensions: 1536` if using OpenAI `text-embedding-3-small`, or `768` for Gemini `text-embedding-004`.)*

---

## Deployment Guide

- **Database:** MongoDB Atlas (with `2dsphere` index on `jobs.location` and Atlas Vector Search index on `chunks`).
- **Backend (Render):**
  - Root Directory: `backend`
  - Build Command: `npm install`
  - Start Command: `npm start`
  - Add all environment variables from `backend/.env.example` with `NODE_ENV=production` and `CLIENT_URL=https://your-vercel-app.vercel.app`.
- **Frontend (Vercel):**
  - Root Directory: `frontend`
  - Framework Preset: `Vite`
  - Add `VITE_API_URL=https://your-render-backend.onrender.com/api`.
