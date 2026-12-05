import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Database, Layers, ShieldCheck } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';

export function RagDebugPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get('id');

  const [history, setHistory] = useState([]);
  const [debugData, setDebugData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDebug = useCallback(async (convId) => {
    if (!convId) return;
    try {
      const res = await api.get(`/ai/debug/${convId}`);
      setDebugData(res.data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    api
      .get('/ai/history')
      .then((res) => {
        const convs = res.data.conversations || [];
        setHistory(convs);
        const targetId = selectedId || convs[0]?._id;
        if (targetId) {
          return loadDebug(targetId);
        }
        return null;
      })
      .catch((err) => setError(getApiErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [selectedId, loadDebug]);

  return (
    <div className="space-y-6 pb-20 md:pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to="/assistant"
            className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-900 mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Ask Rozgar
          </Link>
          <h1 className="text-2xl font-extrabold text-slate-900">RAG Retrieval Debug Dashboard</h1>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-800">
          <ShieldCheck className="h-4 w-4" />
          JWT User-Isolated Retrieval Active
        </div>
      </div>

      {error && <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      {loading ? (
        <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />
      ) : history.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-3">
          <p className="font-bold text-slate-800">No Ask Rozgar conversations recorded yet.</p>
          <Link
            to="/assistant"
            className="inline-block rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950"
          >
            Ask a Question First
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Conversation Selector */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 h-fit">
            <h2 className="text-sm font-extrabold text-slate-900">Your Conversations</h2>
            <div className="space-y-2">
              {history.map((conv) => {
                const active = debugData?.conversationId === conv._id;
                const firstQ = conv.messages?.[0]?.text || 'Conversation';
                return (
                  <button
                    key={conv._id}
                    type="button"
                    onClick={() => setSearchParams({ id: conv._id })}
                    className={`w-full rounded-xl border p-3 text-left text-xs transition cursor-pointer ${
                      active
                        ? 'border-amber-500 bg-amber-50 font-bold text-slate-900'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="truncate">{firstQ}</div>
                    <div className="text-[11px] text-slate-400 mt-1">
                      {new Date(conv.updatedAt).toLocaleString()}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Debug Logs */}
          <div className="lg:col-span-2 space-y-5">
            {debugData?.debugLogs?.map((log, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="rounded-lg bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold text-white">
                      Turn {idx + 1} · Intent: {log.intent}
                    </span>
                    <h3 className="text-base font-extrabold text-slate-900 mt-2">
                      Q: “{log.query}”
                    </h3>
                  </div>
                  <div className="text-right text-[11px] text-slate-500">
                    <div>
                      LLM: {log.provider} ({log.model})
                    </div>
                    <div>
                      Embed: {log.embeddingModel} · {log.latencyMs} ms
                    </div>
                    <div>
                      topK={log.topK} → reranked={log.finalTopK} · Fallback:{' '}
                      {log.fallbackUsed ? 'Yes' : 'No'}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-slate-900">
                  <strong>Answer:</strong> {log.answer}
                </div>

                {/* Retrieved Chunks */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <Layers className="h-3.5 w-3.5" />
                    Retrieved & Reranked Private Chunks ({log.retrievedChunks?.length || 0})
                  </div>

                  {log.retrievedChunks?.length === 0 ? (
                    <p className="text-xs text-slate-400">No private chunks retrieved.</p>
                  ) : (
                    <div className="space-y-2">
                      {log.retrievedChunks.map((chunk, cIdx) => (
                        <div
                          key={cIdx}
                          className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-slate-700">
                            <span className="uppercase text-[11px] text-amber-800">
                              [{chunk.sourceType}]
                            </span>
                            <span>
                              Vector Score: {chunk.vectorScore} · Rerank Score: {chunk.rerankScore}
                            </span>
                          </div>
                          <p className="text-slate-700">{chunk.text}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {log.nearbyJobsCount > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                      Public Geospatial Jobs Matched ({log.nearbyJobsCount})
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {log.nearbyJobs.map((j, jIdx) => (
                        <div
                          key={jIdx}
                          className="rounded-lg border border-emerald-200 bg-emerald-50 p-2 text-xs text-emerald-950"
                        >
                          <div className="font-bold">{j.title}</div>
                          <div>
                            Rs {j.wageAmount} {j.wageType} · {(j.distanceMeters / 1000).toFixed(1)} km
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}

            {/* Indexed Chunks Inventory */}
            {debugData?.indexedChunks && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                  <Database className="h-4 w-4 text-amber-600" />
                  Your Indexed Vector Chunks ({debugData.totalIndexedChunks})
                </div>
                <div className="space-y-2">
                  {debugData.indexedChunks.map((c) => (
                    <div
                      key={c._id}
                      className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs text-slate-700"
                    >
                      <span className="font-bold uppercase text-amber-800 mr-2">
                        [{c.sourceType}]
                      </span>
                      {c.text}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
