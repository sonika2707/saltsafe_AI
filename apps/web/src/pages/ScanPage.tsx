import { Camera, Loader2, Mic, MicOff, Search, Upload } from 'lucide-react';
import React, { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiFetch, ScanItemResult } from '../api/client';

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function ScanPage() {
  const { memberId } = useParams<{ memberId: string }>();
  const navigate = useNavigate();

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const [textInput, setTextInput] = useState('');
  const [speechLang, setSpeechLang] = useState<'en-IN' | 'ta-IN' | 'hi-IN'>('en-IN');
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const goToReview = (items: ScanItemResult[], privacyMasked?: boolean) => {
    navigate(`/members/${memberId}/review`, {
      state: { items, privacyMasked: Boolean(privacyMasked) },
    });
  };

  const handleImageUpload = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      if (memberId) formData.append('familyMemberId', memberId);

      const res = await apiFetch<{ scanId: string; imageSha256: string; items: ScanItemResult[] }>(
        '/scan/image',
        { method: 'POST', body: formData },
      );
      goToReview(res.items, true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image scan failed');
    } finally {
      setLoading(false);
    }
  };

  const handleTextScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{
        scanId: string;
        privacyMasked: boolean;
        items: ScanItemResult[];
      }>('/scan/text', {
        method: 'POST',
        body: JSON.stringify({ text: textInput, familyMemberId: memberId }),
      });
      goToReview(res.items, res.privacyMasked);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Text scan failed');
    } finally {
      setLoading(false);
    }
  };

  const handleVoice = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setError('Speech recognition is not supported in this browser. Please type the medicine name below.');
      return;
    }

    setError('');
    const recognition = new SpeechRec();
    recognition.lang = speechLang;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    setListening(true);
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript ?? '';
      if (transcript) {
        setTextInput((prev) => (prev ? `${prev}, ${transcript}` : transcript));
      }
    };
    recognition.onerror = (event) => {
      setError(`Voice error: ${event.error}`);
      setListening(false);
    };
    recognition.onend = () => {
      setListening(false);
    };
    recognition.start();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-extrabold text-slate-900">Scan Medicine</h1>
        <Link
          to={`/members/${memberId}/medicines`}
          className="rounded-xl border-2 border-slate-300 px-4 py-2 text-base font-bold text-slate-800"
        >
          Back to List
        </Link>
      </div>

      {error && (
        <div role="alert" className="rounded-2xl border-2 border-red-400 bg-red-50 p-4 text-lg font-bold text-red-900">
          {error}
        </div>
      )}

      {loading && (
        <div className="flex items-center gap-3 rounded-2xl border-2 border-brand-600 bg-brand-50 p-5 text-xl font-bold text-brand-800">
          <Loader2 className="h-7 w-7 animate-spin" />
          Reading medicine strip and matching salts...
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <button
          type="button"
          disabled={loading}
          onClick={() => cameraInputRef.current?.click()}
          className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-brand-700 bg-brand-700 p-6 text-xl font-bold text-white hover:bg-brand-800 disabled:opacity-50"
        >
          <Camera className="h-9 w-9" />
          <span>Take Photo</span>
          <span className="text-sm font-normal text-brand-100">
            Photo is never stored — only its hash
          </span>
        </button>
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          className="hidden"
          onChange={(e) => void handleImageUpload(e.target.files?.[0])}
        />

        <button
          type="button"
          disabled={loading}
          onClick={() => uploadInputRef.current?.click()}
          className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-slate-800 bg-white p-6 text-xl font-bold text-slate-900 hover:bg-slate-100 disabled:opacity-50"
        >
          <Upload className="h-9 w-9" />
          <span>Upload Strip / Prescription</span>
          <span className="text-sm font-normal text-slate-600">JPEG, PNG, WEBP (max 5 MB)</span>
        </button>
        <input
          ref={uploadInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => void handleImageUpload(e.target.files?.[0])}
        />
      </div>

      <section className="rounded-2xl border-2 border-slate-300 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-extrabold">Speak or Type Medicine Name</h2>
          <select
            aria-label="Speech language"
            value={speechLang}
            onChange={(e) => setSpeechLang(e.target.value as 'en-IN' | 'ta-IN' | 'hi-IN')}
            className="rounded-xl border-2 border-slate-300 bg-white px-3 py-2 text-base font-semibold"
          >
            <option value="en-IN">English (India)</option>
            <option value="ta-IN">தமிழ் (Tamil)</option>
            <option value="hi-IN">हिन्दी (Hindi)</option>
          </select>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={handleVoice}
          className={`w-full inline-flex items-center justify-center gap-2 rounded-xl border-2 px-5 py-4 text-lg font-bold ${
            listening
              ? 'border-red-600 bg-red-50 text-red-900'
              : 'border-brand-700 bg-brand-50 text-brand-800 hover:bg-brand-100'
          }`}
        >
          {listening ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
          {listening ? 'Listening... Speak medicine name' : 'Tap & Speak Medicine Name'}
        </button>

        <form onSubmit={(e) => void handleTextScan(e)} className="space-y-3">
          <label htmlFor="med-text" className="block text-base font-bold text-slate-800">
            Or type medicine name(s)
          </label>
          <input
            id="med-text"
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder="e.g. dolo 650, combiflam"
            className="w-full rounded-xl border-2 border-slate-300 px-4 py-3 text-lg"
          />
          <button
            type="submit"
            disabled={loading || !textInput.trim()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3.5 text-lg font-bold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Search className="h-5 w-5" />
            Find Matching Brands
          </button>
        </form>
      </section>
    </div>
  );
}
