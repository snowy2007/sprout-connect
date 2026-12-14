import React, { useRef, useState } from 'react';
import {
  Barcode,
  Camera,
  Check,
  FileText,
  Mic,
  MicOff,
  Plus,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { useSprout } from '../context/SproutContext';
import {
  FOOD_CATEGORIES,
  MEASUREMENT_UNITS,
  MeasurementUnit,
  STORAGE_LOCATIONS,
  todayIsoDate,
} from '../types/sprout';

interface ExtractedDraftItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
  weight: number;
  unit: MeasurementUnit;
  storageLocation: string;
  priceInr: number;
  bestBeforeDate: string;
  useByDate: string;
  notes: string;
  confirmed: boolean;
}

export const ScannerView: React.FC = () => {
  const { addInventoryItem, showToast, myRole } = useSprout();
  const canEdit = myRole === 'owner' || myRole === 'editor';

  const [mode, setMode] = useState<'food_image' | 'receipt_ocr' | 'barcode_lookup' | 'voice_parse'>('food_image');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [imageBase64, setImageBase64] = useState<string>('');
  const [mimeType, setMimeType] = useState<string>('');
  const [barcodeInput, setBarcodeInput] = useState('');
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [listening, setListening] = useState(false);

  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [confidenceNote, setConfidenceNote] = useState('');
  const [draftItems, setDraftItems] = useState<ExtractedDraftItem[]>([]);
  const [savingAll, setSavingAll] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setScanError('Please upload a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > 5.5 * 1024 * 1024) {
      setScanError('Image file is too large. Please upload an image under 5.5 MB.');
      return;
    }
    setScanError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      setPreviewUrl(result);
      const base64 = result.split(',')[1] || '';
      setImageBase64(base64);
      setMimeType(file.type);
    };
    reader.readAsDataURL(file);
  };

  const runAiExtraction = async () => {
    setScanning(true);
    setScanError(null);
    try {
      const res = await fetch('/api/ai/scan-food', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          imageBase64,
          mimeType,
          barcode: barcodeInput.trim(),
          textHint: voiceTranscript.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not process scan.');
      }
      setConfidenceNote(data.confidenceNote || '');
      const mapped: ExtractedDraftItem[] = (data.items || []).map((it: Record<string, unknown>, idx: number) => ({
        id: `draft-${Date.now()}-${idx}`,
        name: String(it.name || 'Food Item'),
        category: FOOD_CATEGORIES.includes(it.category as (typeof FOOD_CATEGORIES)[number])
          ? String(it.category)
          : 'Other food items',
        quantity: Number(it.quantity) > 0 ? Number(it.quantity) : 1,
        weight: Number(it.weight) >= 0 ? Number(it.weight) : 0,
        unit: MEASUREMENT_UNITS.includes(it.unit as MeasurementUnit)
          ? (it.unit as MeasurementUnit)
          : 'pieces',
        storageLocation: STORAGE_LOCATIONS.includes(it.storageLocation as (typeof STORAGE_LOCATIONS)[number])
          ? String(it.storageLocation)
          : 'Pantry',
        priceInr: Number(it.priceInr) >= 0 ? Number(it.priceInr) : 0,
        bestBeforeDate: typeof it.bestBeforeDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(it.bestBeforeDate) ? it.bestBeforeDate : '',
        useByDate: typeof it.useByDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(it.useByDate) ? it.useByDate : '',
        notes: String(it.notes || ''),
        confirmed: true,
      }));
      setDraftItems(mapped);
      if (mapped.length === 0) {
        setScanError('No recognizable food items were detected. Try a clearer photo or add manually.');
      }
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Scan failed.');
    } finally {
      setScanning(false);
    }
  };

  const startVoiceEntry = () => {
    const SpeechRecognitionCtor =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      showToast('Voice recognition is not supported in this browser. Type your items below instead.', 'info');
      return;
    }

    const recognition = new SpeechRecognitionCtor() as {
      lang: string;
      interimResults: boolean;
      onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    };
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    setListening(true);
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      setVoiceTranscript((prev) => (prev ? `${prev}, ${transcript}` : transcript));
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const startLiveBarcodeCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      showToast('Live camera is unavailable in this browser. Enter barcode digits manually below.', 'info');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      const BarcodeDetectorCtor = (window as unknown as { BarcodeDetector?: new () => { detect: (el: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> } }).BarcodeDetector;
      if (BarcodeDetectorCtor && videoRef.current) {
        const detector = new BarcodeDetectorCtor();
        const interval = window.setInterval(async () => {
          if (!videoRef.current) {
            clearInterval(interval);
            return;
          }
          try {
            const found = await detector.detect(videoRef.current);
            if (found.length > 0 && found[0].rawValue) {
              setBarcodeInput(found[0].rawValue);
              stream.getTracks().forEach((t) => t.stop());
              setCameraActive(false);
              clearInterval(interval);
              showToast(`Detected barcode: ${found[0].rawValue}`, 'success');
            }
          } catch {
            // Keep scanning
          }
        }, 600);
      } else {
        showToast('BarcodeDetector API not available in this browser — enter barcode digits manually or upload a product photo.', 'info');
      }
    } catch {
      showToast('Camera permission denied or unavailable. Use manual barcode or photo upload.', 'info');
      setCameraActive(false);
    }
  };

  const updateDraft = (id: string, patch: Partial<ExtractedDraftItem>) => {
    setDraftItems((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  };

  const saveConfirmedItems = async () => {
    const selected = draftItems.filter((d) => d.confirmed && d.name.trim());
    if (selected.length === 0) return;
    setSavingAll(true);
    try {
      for (const item of selected) {
        await addInventoryItem({
          name: item.name,
          category: item.category,
          quantity: item.quantity,
          weight: item.weight,
          unit: item.unit,
          purchaseDate: todayIsoDate(),
          bestBeforeDate: item.bestBeforeDate,
          useByDate: item.useByDate,
          condition: 'Fresh',
          storageLocation: item.storageLocation,
          priceInr: item.priceInr,
          notes: item.notes || 'Added via Smart Scanner (user confirmed)',
        });
      }
      setDraftItems([]);
      setPreviewUrl('');
      setImageBase64('');
      setVoiceTranscript('');
      setBarcodeInput('');
    } finally {
      setSavingAll(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#16221B] tracking-tight">Smart Food &amp; Receipt Scanner</h1>
        <p className="text-xs text-[#54665B] mt-0.5">
          Identify produce, extract Indian grocery bills, scan barcodes, or speak items—then confirm dates before saving
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#EDF2ED] rounded-xl w-fit">
        {[
          { id: 'food_image', label: 'Food Photo AI', icon: Camera },
          { id: 'receipt_ocr', label: 'Receipt OCR', icon: FileText },
          { id: 'barcode_lookup', label: 'Barcode', icon: Barcode },
          { id: 'voice_parse', label: 'Voice Entry', icon: Mic },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setMode(tab.id as typeof mode);
                setScanError(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                active ? 'bg-white text-[#16221B] shadow-xs' : 'text-[#54665B] hover:text-[#16221B]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Safety Verification Callout */}
      <div className="bg-[#EEF4EF] border border-[#C8DACB] rounded-xl p-4 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-[#1E4D35] shrink-0 mt-0.5" />
        <p className="text-xs text-[#1E3B2B] leading-relaxed">
          <strong>Date Verification Policy:</strong> Sprout never invents an expiry date from a food photo or barcode. Always verify the printed Best-Before or Use-By date on your packaging before saving.
        </p>
      </div>

      {/* Input Area */}
      <div className="bg-white border border-[#DCE4DC] rounded-xl p-6 space-y-4">
        {(mode === 'food_image' || mode === 'receipt_ocr') && (
          <div className="grid md:grid-cols-2 gap-6 items-center">
            <label className="border-2 border-dashed border-[#C8D4C8] rounded-xl p-8 text-center hover:border-[#1E4D35] transition-colors cursor-pointer flex flex-col items-center justify-center gap-2 bg-[#F9FAF7]">
              <Upload className="w-6 h-6 text-[#1E4D35]" />
              <span className="text-sm font-semibold text-[#16221B]">
                {mode === 'food_image' ? 'Upload a photo of vegetables, fruits, or groceries' : 'Upload a grocery bill / kirana receipt'}
              </span>
              <span className="text-xs text-[#54665B]">JPEG, PNG, or WebP up to 6 MB</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleFileUpload(e.target.files?.[0])}
              />
            </label>

            <div className="rounded-xl border border-[#DCE4DC] bg-[#F5F8F5] min-h-[180px] flex items-center justify-center overflow-hidden">
              {previewUrl ? (
                <img src={previewUrl} alt="Uploaded scan preview" className="max-h-60 w-full object-contain" />
              ) : (
                <p className="text-xs text-[#54665B]">Image preview will appear here</p>
              )}
            </div>
          </div>
        )}

        {mode === 'barcode_lookup' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={barcodeInput}
                onChange={(e) => setBarcodeInput(e.target.value)}
                placeholder="Enter packaged product barcode (e.g. 8901058852412)"
                className="flex-1 px-3.5 py-2.5 text-sm font-mono rounded-lg border border-[#DCE4DC] focus:outline-none focus:border-[#1E4D35]"
              />
              <button
                type="button"
                onClick={startLiveBarcodeCamera}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#DCE4DC] text-xs font-semibold text-[#16221B] hover:bg-[#F3F6F3] cursor-pointer"
              >
                <Camera className="w-4 h-4 text-[#1E4D35]" />
                Use Camera Scanner
              </button>
            </div>
            <input
              type="text"
              value={voiceTranscript}
              onChange={(e) => setVoiceTranscript(e.target.value)}
              placeholder="Optional product name or label note (e.g. Aashirvaad Atta 5 kg)"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#DCE4DC] focus:outline-none focus:border-[#1E4D35]"
            />
            {cameraActive && (
              <video ref={videoRef} className="w-full max-w-md rounded-xl border border-[#DCE4DC]" muted playsInline />
            )}
          </div>
        )}

        {mode === 'voice_parse' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={startVoiceEntry}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  listening ? 'bg-red-600 text-white' : 'bg-[#EEF4EF] text-[#1E4D35] hover:bg-[#DFECE1]'
                }`}
              >
                {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                <span>{listening ? 'Listening...' : 'Speak Groceries (en-IN)'}</span>
              </button>
              <span className="text-xs text-[#54665B]">
                Example: &ldquo;2 kg tomatoes for 80 rupees, 1 packet turmeric, 500 ml milk&rdquo;
              </span>
            </div>
            <textarea
              rows={3}
              value={voiceTranscript}
              onChange={(e) => setVoiceTranscript(e.target.value)}
              placeholder="Spoken or typed grocery items..."
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#DCE4DC] focus:outline-none focus:border-[#1E4D35]"
            />
          </div>
        )}

        {scanError && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{scanError}</div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            disabled={scanning}
            onClick={runAiExtraction}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1E4D35] text-white text-xs font-semibold hover:bg-[#163A28] disabled:opacity-60 cursor-pointer"
          >
            <span>{scanning ? 'Analyzing with Groq AI...' : 'Extract & Preview Items'}</span>
          </button>
        </div>
      </div>

      {/* Mandatory Confirmation Queue */}
      {draftItems.length > 0 && (
        <section className="bg-white border border-[#DCE4DC] rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#16221B]">Confirm Extracted Items &amp; Expiry Dates</h2>
              <p className="text-xs text-[#54665B]">
                {confidenceNote || 'Verify names, quantities, and enter printed Best-Before or Use-By dates before saving.'}
              </p>
            </div>
            {canEdit && (
              <button
                type="button"
                disabled={savingAll}
                onClick={saveConfirmedItems}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E4D35] text-white text-xs font-semibold hover:bg-[#163A28] disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>{savingAll ? 'Saving...' : 'Confirm & Save Selected'}</span>
              </button>
            )}
          </div>

          <div className="divide-y divide-[#EDF2ED]">
            {draftItems.map((d) => (
              <div key={d.id} className="py-4 grid sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
                <div className="lg:col-span-2">
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#16221B] mb-1">
                    <input
                      type="checkbox"
                      checked={d.confirmed}
                      onChange={(e) => updateDraft(d.id, { confirmed: e.target.checked })}
                      className="accent-[#1E4D35]"
                    />
                    <span>Item Name</span>
                  </label>
                  <input
                    type="text"
                    value={d.name}
                    onChange={(e) => updateDraft(d.id, { name: e.target.value })}
                    className="w-full px-3 py-1.5 text-sm rounded-lg border border-[#DCE4DC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#54665B] mb-1">Category</label>
                  <select
                    value={d.category}
                    onChange={(e) => updateDraft(d.id, { category: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-sm rounded-lg border border-[#DCE4DC] bg-white"
                  >
                    {FOOD_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="block text-xs font-medium text-[#54665B] mb-1">Qty</label>
                    <input
                      type="number"
                      step="0.1"
                      value={d.quantity}
                      onChange={(e) => updateDraft(d.id, { quantity: Number(e.target.value) })}
                      className="w-full px-2 py-1.5 text-sm rounded-lg border border-[#DCE4DC] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#54665B] mb-1">Unit</label>
                    <select
                      value={d.unit}
                      onChange={(e) => updateDraft(d.id, { unit: e.target.value as MeasurementUnit })}
                      className="w-full px-1.5 py-1.5 text-sm rounded-lg border border-[#DCE4DC] bg-white"
                    >
                      {MEASUREMENT_UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#54665B] mb-1">Best-Before Date</label>
                  <input
                    type="date"
                    value={d.bestBeforeDate}
                    onChange={(e) => updateDraft(d.id, { bestBeforeDate: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-[#DCE4DC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#54665B] mb-1">Use-By Date (if perishable)</label>
                  <input
                    type="date"
                    value={d.useByDate}
                    onChange={(e) => updateDraft(d.id, { useByDate: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-[#DCE4DC]"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs text-[#3D6A51]">
            <Check className="w-4 h-4" />
            <span>Only checked items with verified details will be added to your household inventory.</span>
          </div>
        </section>
      )}
    </div>
  );
};
