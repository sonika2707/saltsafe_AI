import { Html5Qrcode } from 'html5-qrcode';
import { AlertOctagon, Camera, CheckCircle2, Clock, HelpCircle, QrCode } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../api/client';
import { DemoBadge } from '../components/Layout';

interface VerifyResult {
  verdict: 'verified' | 'mismatch' | 'unknown' | 'expired';
  mismatchedFields: string[];
  registryRecord: {
    brandName: string;
    batchNo: string;
    mfgDate: string;
    expDate: string;
    uniqueProductId: string;
  } | null;
  registryNote: string;
  isDemoData: boolean;
}

export function VerifyPage() {
  const [qrPayload, setQrPayload] = useState('');
  const [labelText, setLabelText] = useState('');
  const [scanningCamera, setScanningCamera] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<VerifyResult | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);

  useEffect(() => {
    return () => {
      if (scannerRef.current?.isScanning) {
        void scannerRef.current.stop().catch(() => undefined);
      }
    };
  }, []);

  const startScanner = async () => {
    setCameraError('');
    try {
      const qr = new Html5Qrcode('qr-reader-region');
      scannerRef.current = qr;
      setScanningCamera(true);
      await qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          setQrPayload(decodedText);
          void stopScanner();
        },
        () => {
          // ignore per-frame decode misses
        },
      );
    } catch (err) {
      setScanningCamera(false);
      setCameraError(
        err instanceof Error
          ? `Camera unavailable (${err.message}). You can paste or load a demo QR payload below.`
          : 'Camera unavailable. Paste or load a demo QR payload below.',
      );
    }
  };

  const stopScanner = async () => {
    try {
      if (scannerRef.current?.isScanning) {
        await scannerRef.current.stop();
      }
    } catch {
      // ignore stop errors
    } finally {
      setScanningCamera(false);
    }
  };

  const loadGenuineSample = () => {
    setQrPayload(
      JSON.stringify({
        unique_product_id: 'SS-DOLO-2026-0001',
        brand_name: 'Dolo 650',
        batch_no: 'DL2601A',
        mfg_date: '2026-01-15',
        exp_date: '2028-12-31',
      }),
    );
    setLabelText('Dolo 650 Tablets\nBatch No: DL2601A\nMFG: 01/2026\nEXP: 12/2028');
    setResult(null);
  };

  const loadMismatchSample = () => {
    setQrPayload(
      JSON.stringify({
        unique_product_id: 'SS-DOLO-2026-0001',
        brand_name: 'Dolo 650',
        batch_no: 'DL2601A',
        mfg_date: '2026-01-15',
        exp_date: '2028-12-31',
      }),
    );
    setLabelText('Dolo 650 Tablets\nBatch No: FAKE-8812\nMFG: 01/2026\nEXP: 03/2027');
    setResult(null);
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<VerifyResult>('/verify/qr', {
        method: 'POST',
        body: JSON.stringify({ qrPayload, labelText }),
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setLoading(false);
    }
  };

  const renderVerdict = (res: VerifyResult) => {
    const config = {
      verified: {
        box: 'border-emerald-600 bg-emerald-50 text-emerald-950',
        icon: <CheckCircle2 className="h-9 w-9 text-emerald-700 shrink-0" />,
        title: 'Verified Genuine (Simulated Registry)',
        desc: 'QR payload matches the simulated manufacturer registry and the printed label.',
      },
      mismatch: {
        box: 'border-red-600 bg-red-50 text-red-950',
        icon: <AlertOctagon className="h-9 w-9 text-red-700 shrink-0" />,
        title: 'Mismatch Detected',
        desc: 'The QR code and printed label / simulated registry do not match.',
      },
      expired: {
        box: 'border-amber-600 bg-amber-50 text-amber-950',
        icon: <Clock className="h-9 w-9 text-amber-700 shrink-0" />,
        title: 'Batch Expired',
        desc: 'This batch matches the simulated registry, but its expiry date has passed.',
      },
      unknown: {
        box: 'border-slate-600 bg-slate-100 text-slate-900',
        icon: <HelpCircle className="h-9 w-9 text-slate-700 shrink-0" />,
        title: 'Unknown Product ID',
        desc: 'This QR code was not found in the simulated manufacturer registry.',
      },
    }[res.verdict];

    return (
      <section className={`rounded-2xl border-2 p-5 space-y-3 ${config.box}`}>
        <div className="flex items-start gap-3">
          {config.icon}
          <div>
            <h2 className="text-2xl font-extrabold">{config.title}</h2>
            <p className="text-base font-medium">{config.desc}</p>
          </div>
        </div>

        {res.mismatchedFields.length > 0 && (
          <div className="rounded-xl bg-white/80 p-3">
            <p className="text-base font-bold">Mismatched fields:</p>
            <ul className="list-disc pl-5 text-base font-semibold">
              {res.mismatchedFields.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </div>
        )}

        {res.registryRecord && (
          <p className="text-sm font-semibold">
            Simulated registry record: {res.registryRecord.brandName} • Batch{' '}
            {res.registryRecord.batchNo} • Exp {res.registryRecord.expDate} (
            {res.registryRecord.uniqueProductId})
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <DemoBadge label={res.registryNote} />
        </div>
      </section>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">Verify Medicine Strip</h1>
          <p className="text-base text-slate-600">
            Compare the strip&apos;s QR code against the printed label and simulated manufacturer registry.
          </p>
        </div>
        <DemoBadge label="Simulated registry (demo)" />
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={loadGenuineSample}
          className="rounded-xl border-2 border-emerald-600 bg-emerald-50 px-4 py-2.5 text-base font-bold text-emerald-950"
        >
          Load Genuine Demo Strip
        </button>
        <button
          type="button"
          onClick={loadMismatchSample}
          className="rounded-xl border-2 border-red-500 bg-red-50 px-4 py-2.5 text-base font-bold text-red-950"
        >
          Load Mismatch Demo Strip
        </button>
      </div>

      <section className="rounded-2xl border-2 border-slate-300 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-extrabold flex items-center gap-2">
            <QrCode className="h-6 w-6 text-brand-700" />
            1. Scan Strip QR Code
          </h2>
          {!scanningCamera ? (
            <button
              type="button"
              onClick={() => void startScanner()}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-base font-bold text-white"
            >
              <Camera className="h-5 w-5" />
              Start QR Camera
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void stopScanner()}
              className="rounded-xl bg-red-600 px-4 py-2.5 text-base font-bold text-white"
            >
              Stop Camera
            </button>
          )}
        </div>

        <div id="qr-reader-region" className="max-w-sm mx-auto" />
        {cameraError && (
          <p className="text-base font-semibold text-amber-900 bg-amber-50 p-3 rounded-xl">
            {cameraError}
          </p>
        )}

        <form onSubmit={(e) => void handleVerify(e)} className="space-y-4">
          <div>
            <label htmlFor="qrPayload" className="block text-base font-bold text-slate-800">
              Decoded QR Payload
            </label>
            <textarea
              id="qrPayload"
              required
              rows={3}
              value={qrPayload}
              onChange={(e) => setQrPayload(e.target.value)}
              placeholder='e.g. {"unique_product_id":"SS-DOLO-2026-0001","brand_name":"Dolo 650","batch_no":"DL2601A","exp_date":"2028-12-31"}'
              className="mt-1 w-full rounded-xl border-2 border-slate-300 px-3 py-2 text-base font-mono"
            />
          </div>

          <div>
            <label htmlFor="labelText" className="block text-base font-bold text-slate-800">
              2. Printed Strip Label Text (Batch No &amp; Expiry Date)
            </label>
            <textarea
              id="labelText"
              required
              rows={3}
              value={labelText}
              onChange={(e) => setLabelText(e.target.value)}
              placeholder="e.g. Dolo 650 Batch No DL2601A EXP 12/2028"
              className="mt-1 w-full rounded-xl border-2 border-slate-300 px-3 py-2 text-base"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-slate-900 px-5 py-3.5 text-lg font-bold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {loading ? 'Verifying against simulated registry...' : 'Verify Strip'}
          </button>
        </form>
      </section>

      {error && (
        <div role="alert" className="rounded-xl border-2 border-red-400 bg-red-50 p-4 text-base font-bold text-red-900">
          {error}
        </div>
      )}

      {result && renderVerdict(result)}
    </div>
  );
}
