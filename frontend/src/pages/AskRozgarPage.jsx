import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Mic,
  MicOff,
  Send,
  Volume2,
  VolumeX,
  Bug,
  Sparkles,
  RotateCcw,
  AlertCircle,
} from 'lucide-react';
import { useSpeechToText, useTextToSpeech } from 'speech-to-speech';
import { api, getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLocationContext } from '../context/LocationContext';

const QUICK_QUESTIONS = [
  'What jobs are near me?',
  'What is my current rating?',
  'What is the status of my applications?',
  'Which of my applications have been shortlisted?',
  'Which jobs have I completed?',
  'Which of those jobs pays the most?',
];

export function AskRozgarPage() {
  const { language } = useAuth();
  const { coords, radiusKm } = useLocationContext();

  const [voiceState, setVoiceState] = useState('Idle'); // Idle | Listening | Thinking | Speaking | Error
  const [interimText, setInterimText] = useState('');
  const [typedInput, setTypedInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [conversationId, setConversationId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [muted, setMuted] = useState(false);
  const [ttsEngineLabel, setTtsEngineLabel] = useState('Piper Neural TTS');

  const conversationIdRef = useRef(null);
  conversationIdRef.current = conversationId;

  const mutedRef = useRef(false);
  mutedRef.current = muted;

  const tts = useTextToSpeech();
  const ttsInitializedRef = useRef(false);

  useEffect(() => {
    let mounted = true;
    const initPiper = async () => {
      try {
        await tts.initialize({
          voiceId: 'en_US-hfc_female-medium',
          autoPlay: true,
          enableWasmCache: true,
        });
        if (mounted) {
          ttsInitializedRef.current = true;
          setTtsEngineLabel('Piper Neural TTS (ONNX)');
        }
      } catch {
        if (mounted) {
          ttsInitializedRef.current = false;
          setTtsEngineLabel('Browser Speech Synthesis');
        }
      }
    };
    initPiper();
    return () => {
      mounted = false;
      try {
        tts.stopSpeaking?.();
      } catch {
        // Ignore cleanup errors
      }
      window.speechSynthesis?.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const speakAnswer = useCallback(
    async (text) => {
      if (mutedRef.current || !text) {
        setVoiceState('Idle');
        return;
      }

      setVoiceState('Speaking');

      if (ttsInitializedRef.current && tts.isReady?.()) {
        try {
          await tts.speakSentences(text);
          setVoiceState('Idle');
          return;
        } catch {
          // Fall back to browser speechSynthesis
        }
      }

      if ('speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          const utterance = new SpeechSynthesisUtterance(text);
          utterance.lang = language === 'hi' ? 'hi-IN' : 'en-IN';
          utterance.rate = 0.95;
          utterance.onend = () => setVoiceState('Idle');
          utterance.onerror = () => setVoiceState('Idle');
          window.speechSynthesis.speak(utterance);
          return;
        } catch {
          // Ignore synthesis failure
        }
      }

      setVoiceState('Idle');
    },
    [language, tts]
  );

  const submitQuestion = useCallback(
    async (rawQuestion) => {
      const question = String(rawQuestion || '').trim();
      if (!question) return;

      setErrorMsg('');
      setInterimText('');
      setVoiceState('Thinking');
      setMessages((prev) => [...prev, { role: 'user', text: question }]);

      try {
        const res = await api.post('/ai/ask', {
          question,
          conversationId: conversationIdRef.current,
          lat: coords.lat,
          lng: coords.lng,
          radiusKm,
        });

        setConversationId(res.data.conversationId);
        const answer = res.data.answer;
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', text: answer, debug: res.data.debug },
        ]);

        await speakAnswer(answer);
      } catch (err) {
        setVoiceState('Error');
        setErrorMsg(getApiErrorMessage(err, 'Failed to get response from Ask Rozgar.'));
      }
    },
    [coords.lat, coords.lng, radiusKm, speakAnswer]
  );

  const stt = useSpeechToText({
    onInterimTranscript: (text) => {
      setInterimText(text);
    },
    onFinalTranscript: (text) => {
      if (text && text.trim()) {
        submitQuestion(text.trim());
      } else {
        setVoiceState('Idle');
      }
    },
    onLog: (msg, level) => {
      if (level === 'error') {
        setVoiceState('Error');
        setErrorMsg(
          'Microphone or speech recognition error. Please allow microphone permission or type your question.'
        );
      }
    },
  });

  const handleToggleMic = async () => {
    setErrorMsg('');
    if (voiceState === 'Listening' || stt.listening) {
      try {
        stt.stopTranscript();
      } catch {
        setVoiceState('Idle');
      }
      return;
    }

    try {
      tts.stopSpeaking?.();
      window.speechSynthesis?.cancel();
    } catch {
      // Ignore
    }

    if (!('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
      setVoiceState('Error');
      setErrorMsg(
        'Voice recognition requires Chrome, Edge, or Safari. You can still type or tap a quick question below!'
      );
      return;
    }

    try {
      setVoiceState('Listening');
      setInterimText('');
      await stt.startTranscript({
        continueOnSilence: false,
        silenceThresholdMs: 1600,
        language: language === 'hi' ? 'hi-IN' : 'en-IN',
      });
    } catch {
      setVoiceState('Error');
      setErrorMsg(
        'Microphone permission denied or unavailable. Please check browser mic permissions.'
      );
    }
  };

  const handleStopSpeaking = () => {
    try {
      tts.stopSpeaking?.();
    } catch {
      // Ignore
    }
    window.speechSynthesis?.cancel();
    setVoiceState('Idle');
  };

  const handleTypedSubmit = (e) => {
    e.preventDefault();
    if (!typedInput.trim()) return;
    const q = typedInput;
    setTypedInput('');
    submitQuestion(q);
  };

  const handleNewChat = () => {
    handleStopSpeaking();
    setMessages([]);
    setConversationId(null);
    setErrorMsg('');
    setInterimText('');
    setVoiceState('Idle');
  };

  const stateColors = {
    Idle: 'bg-slate-100 text-slate-700',
    Listening: 'bg-rose-100 text-rose-800',
    Thinking: 'bg-amber-100 text-amber-900',
    Speaking: 'bg-emerald-100 text-emerald-800',
    Error: 'bg-rose-100 text-rose-800',
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-24 md:pb-8">
      {/* Header */}
      <div className="rounded-3xl bg-slate-900 p-6 text-white shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
            <Sparkles className="h-4 w-4" /> Ask Rozgar Voice Assistant
          </div>
          <h1 className="text-2xl font-extrabold mt-1">Speak or Ask About Your Work</h1>
          <p className="text-xs text-slate-300 mt-1">
            Voice Engine: {ttsEngineLabel} · Grounded in your live Rozgar data
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (!muted) handleStopSpeaking();
              setMuted((m) => !m);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-bold hover:bg-white/20 cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            {muted ? 'Unmute' : 'Voice On'}
          </button>

          <button
            type="button"
            onClick={handleNewChat}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-bold hover:bg-white/20 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" /> New Chat
          </button>

          <Link
            to={conversationId ? `/assistant/debug?id=${conversationId}` : '/assistant/debug'}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-400"
          >
            <Bug className="h-4 w-4" /> RAG Debug
          </Link>
        </div>
      </div>

      {/* Microphone Control Center */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col items-center text-center space-y-4">
        <span
          className={`rounded-full px-4 py-1 text-xs font-extrabold uppercase tracking-wider ${stateColors[voiceState]}`}
        >
          State: {voiceState}
        </span>

        <div className="relative flex items-center justify-center py-2">
          {voiceState === 'Listening' && (
            <span className="voice-pulse-ring absolute h-24 w-24 rounded-full bg-rose-400/50" />
          )}
          <button
            type="button"
            onClick={voiceState === 'Speaking' ? handleStopSpeaking : handleToggleMic}
            disabled={voiceState === 'Thinking'}
            className={`relative z-10 flex h-20 w-20 items-center justify-center rounded-full shadow-lg transition cursor-pointer ${
              voiceState === 'Listening'
                ? 'bg-rose-600 text-white hover:bg-rose-500'
                : voiceState === 'Speaking'
                ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
            } disabled:opacity-60`}
            aria-label="Toggle Ask Rozgar microphone"
          >
            {voiceState === 'Listening' ? (
              <MicOff className="h-9 w-9" />
            ) : voiceState === 'Speaking' ? (
              <VolumeX className="h-9 w-9" />
            ) : (
              <Mic className="h-9 w-9" />
            )}
          </button>
        </div>

        <p className="text-sm font-medium text-slate-600">
          {voiceState === 'Listening'
            ? interimText || 'Listening... speak your question clearly'
            : voiceState === 'Thinking'
            ? 'Searching your records and nearby jobs...'
            : voiceState === 'Speaking'
            ? 'Speaking answer aloud... (tap to stop)'
            : 'Tap the microphone and ask a question in English or Hindi'}
        </p>

        {errorMsg && (
          <div className="w-full flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-left text-xs font-medium text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* Quick Prompts */}
      <div className="space-y-2">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Try asking:
        </div>
        <div className="flex flex-wrap gap-2">
          {QUICK_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={voiceState === 'Thinking'}
              onClick={() => submitQuestion(q)}
              className="rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-amber-400 hover:bg-amber-50 cursor-pointer"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Conversation Transcript */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 min-h-[220px]">
        {messages.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-400">
            Your conversation with Ask Rozgar will appear here.
          </div>
        ) : (
          <div className="space-y-3">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-slate-900 text-white'
                      : 'bg-amber-50 border border-amber-200 text-slate-900'
                  }`}
                >
                  <p>{m.text}</p>
                  {m.role === 'assistant' && m.debug && (
                    <div className="mt-2 pt-2 border-t border-amber-200/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-800">
                      <span>
                        Chunks: {m.debug.retrievedChunks?.length || 0} · Nearby Jobs:{' '}
                        {m.debug.nearbyJobsCount || 0} · {m.debug.latencyMs}ms
                      </span>
                      <button
                        type="button"
                        onClick={() => speakAnswer(m.text)}
                        className="inline-flex items-center gap-1 font-bold hover:underline cursor-pointer"
                      >
                        <Volume2 className="h-3.5 w-3.5" /> Replay
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleTypedSubmit} className="flex gap-2 pt-2 border-t border-slate-100">
          <input
            type="text"
            value={typedInput}
            onChange={(e) => setTypedInput(e.target.value)}
            placeholder="Or type your question here..."
            className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={voiceState === 'Thinking' || !typedInput.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50 cursor-pointer"
          >
            <Send className="h-4 w-4" /> Ask
          </button>
        </form>
      </div>
    </div>
  );
}
