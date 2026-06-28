'use client';

import { useState, useCallback, useRef, useEffect } from 'react';

type FileStatus = 'pending' | 'processing' | 'done' | 'error';

interface FileItem {
  id: string;
  file: File;
  status: FileStatus;
  originalSize: number;
  compressedSize?: number;
  savings?: number;
  webpData?: string;
  filename?: string;
  error?: string;
  compressionCount?: number;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function generateId(): string {
  return Math.random().toString(36).slice(2, 9);
}

export default function Compressor() {
  const [apiKey, setApiKey] = useState('');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [apiKeySaved, setApiKeySaved] = useState(false);
  const [items, setItems] = useState<FileItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [compressionCount, setCompressionCount] = useState<number | null>(null);
  const [usageLoading, setUsageLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragCounter = useRef(0);

  const fetchUsage = useCallback(async (key: string) => {
    setUsageLoading(true);
    try {
      const res = await fetch('/api/usage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: key }),
      });
      const data = await res.json();
      if (res.ok && data.compressionCount != null) {
        setCompressionCount(data.compressionCount);
      }
    } finally {
      setUsageLoading(false);
    }
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem('tinify_api_key');
    if (saved) {
      setApiKey(saved);
      setApiKeyInput(saved);
      setApiKeySaved(true);
      fetchUsage(saved);
    }
  }, [fetchUsage]);

  const saveApiKey = () => {
    const trimmed = apiKeyInput.trim();
    if (!trimmed) return;
    localStorage.setItem('tinify_api_key', trimmed);
    setApiKey(trimmed);
    setApiKeySaved(true);
    fetchUsage(trimmed);
  };

  const clearApiKey = () => {
    localStorage.removeItem('tinify_api_key');
    setApiKey('');
    setApiKeyInput('');
    setApiKeySaved(false);
  };

  const processFile = useCallback(
    async (item: FileItem) => {
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, status: 'processing' } : i))
      );

      const form = new FormData();
      form.append('file', item.file);
      form.append('apiKey', apiKey);

      try {
        const res = await fetch('/api/compress', { method: 'POST', body: form });
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error ?? 'Compression failed');
        }

        if (data.compressionCount != null) {
          setCompressionCount(data.compressionCount);
        }

        setItems((prev) =>
          prev.map((i) =>
            i.id === item.id
              ? {
                  ...i,
                  status: 'done',
                  compressedSize: data.compressedSize,
                  savings: data.savings,
                  webpData: data.webpData,
                  filename: data.filename,
                }
              : i
          )
        );
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Unknown error';
        setItems((prev) =>
          prev.map((i) => (i.id === item.id ? { ...i, status: 'error', error: message } : i))
        );
      }
    },
    [apiKey]
  );

  const addFiles = useCallback(
    (files: File[]) => {
      const images = files.filter((f) => f.type.startsWith('image/'));
      if (!images.length) return;

      const newItems: FileItem[] = images.map((file) => ({
        id: generateId(),
        file,
        status: 'pending',
        originalSize: file.size,
      }));

      setItems((prev) => [...prev, ...newItems]);

      newItems.forEach((item) => processFile(item));
    },
    [processFile]
  );

  const onDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    dragCounter.current++;
    setIsDragging(true);
  };

  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    dragCounter.current--;
    if (dragCounter.current === 0) setIsDragging(false);
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    dragCounter.current = 0;
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files);
    addFiles(files);
  };

  const onFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      addFiles(Array.from(e.target.files));
      e.target.value = '';
    }
  };

  const downloadFile = (item: FileItem) => {
    if (!item.webpData || !item.filename) return;
    const a = document.createElement('a');
    a.href = item.webpData;
    a.download = item.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const downloadAll = () => {
    items.filter((i) => i.status === 'done').forEach(downloadFile);
  };

  const clearAll = () => setItems([]);

  const doneCount = items.filter((i) => i.status === 'done').length;
  const totalSaved = items
    .filter((i) => i.status === 'done' && i.compressedSize != null)
    .reduce((acc, i) => acc + i.originalSize - (i.compressedSize ?? 0), 0);

  return (
    <div className="min-h-screen bg-neutral-950 text-white">
      <header className="border-b border-neutral-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center text-sm font-bold text-black">
            W
          </div>
          <div>
            <h1 className="font-semibold text-sm leading-none">TinyWebP</h1>
            <p className="text-xs text-neutral-500 mt-0.5">Compress images to WebP via Tinify</p>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-8 space-y-6">
        {/* API Key */}
        <section className="bg-neutral-900 border border-neutral-800 rounded-xl p-5">
          <label className="block text-xs font-medium text-neutral-400 mb-2">Tinify API Key</label>
          <div className="flex gap-2">
            <input
              type="password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && saveApiKey()}
              placeholder="Paste your API key here"
              className="flex-1 bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white placeholder-neutral-600 focus:outline-none focus:border-emerald-500 transition-colors"
            />
            {apiKeySaved ? (
              <button
                onClick={clearApiKey}
                className="px-4 py-2 text-sm rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 border border-neutral-700 transition-colors"
              >
                Clear
              </button>
            ) : (
              <button
                onClick={saveApiKey}
                disabled={!apiKeyInput.trim()}
                className="px-4 py-2 text-sm rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed text-black font-medium transition-colors"
              >
                Save
              </button>
            )}
          </div>
          {apiKeySaved && (
            <div className="mt-3">
              {usageLoading ? (
                <p className="text-xs text-neutral-500">Checking usage...</p>
              ) : compressionCount != null ? (
                <div className="flex items-center gap-3">
                  <div className="flex-1 h-1.5 bg-neutral-800 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.min((compressionCount / 500) * 100, 100)}%`,
                        backgroundColor: compressionCount >= 450 ? '#f87171' : compressionCount >= 350 ? '#fb923c' : '#10b981',
                      }}
                    />
                  </div>
                  <span className="text-xs text-neutral-400 whitespace-nowrap">
                    <span className={compressionCount >= 450 ? 'text-red-400' : compressionCount >= 350 ? 'text-orange-400' : 'text-emerald-500'}>
                      {compressionCount}
                    </span>
                    {' / 500 used · '}
                    <span className="text-white">{500 - compressionCount} remaining</span>
                  </span>
                </div>
              ) : (
                <p className="text-xs text-emerald-500">API key saved in browser storage.</p>
              )}
            </div>
          )}
        </section>

        {/* Drop zone */}
        <div
          onDragEnter={onDragEnter}
          onDragLeave={onDragLeave}
          onDragOver={onDragOver}
          onDrop={onDrop}
          onClick={() => apiKey && fileInputRef.current?.click()}
          className={`
            relative border-2 border-dashed rounded-xl p-12 text-center transition-all
            ${apiKey ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'}
            ${isDragging
              ? 'border-emerald-500 bg-emerald-500/5'
              : 'border-neutral-700 hover:border-neutral-600 bg-neutral-900/50'
            }
          `}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*"
            className="hidden"
            onChange={onFileInput}
          />
          <div className="flex flex-col items-center gap-3">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center text-2xl ${isDragging ? 'bg-emerald-500/20' : 'bg-neutral-800'}`}>
              {isDragging ? '↓' : '↑'}
            </div>
            <div>
              <p className="text-sm font-medium text-white">
                {isDragging ? 'Drop images here' : 'Drag & drop images'}
              </p>
              <p className="text-xs text-neutral-500 mt-1">
                {apiKey ? 'or click to select files — PNG, JPEG, WebP, GIF' : 'Save an API key first'}
              </p>
            </div>
          </div>
        </div>

        {/* Free plan notice */}
        <p className="text-xs text-neutral-500 text-center -mt-2">
          Free plan: 500 compressions/month &mdash; each image counts as 1. Resets on the 1st of each month.{' '}
          <a
            href="https://tinify.com/pricing/api"
            target="_blank"
            rel="noopener noreferrer"
            className="text-neutral-400 underline underline-offset-2 hover:text-white transition-colors"
          >
            Upgrade
          </a>{' '}
          if you need more.
        </p>

        {/* Summary bar */}
        {items.length > 0 && (
          <div className="flex items-center justify-between py-2">
            <div className="flex items-center gap-4 text-xs text-neutral-400">
              <span>{items.length} file{items.length !== 1 ? 's' : ''}</span>
              {doneCount > 0 && (
                <span className="text-emerald-500">
                  Saved {formatBytes(totalSaved)} total
                </span>
              )}
            </div>
            <div className="flex gap-2">
              {doneCount > 1 && (
                <button
                  onClick={downloadAll}
                  className="text-xs px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-medium transition-colors"
                >
                  Download all ({doneCount})
                </button>
              )}
              <button
                onClick={clearAll}
                className="text-xs px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 border border-neutral-700 transition-colors"
              >
                Clear
              </button>
            </div>
          </div>
        )}

        {/* File list */}
        {items.length > 0 && (
          <div className="space-y-2">
            {items.map((item) => (
              <div
                key={item.id}
                className="bg-neutral-900 border border-neutral-800 rounded-xl p-4 flex items-center gap-4"
              >
                {/* Preview */}
                <div className="w-12 h-12 rounded-lg bg-neutral-800 overflow-hidden flex-shrink-0">
                  {item.webpData ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.webpData} alt={item.filename} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-neutral-600 text-xs">
                      {item.status === 'processing' ? (
                        <span className="animate-spin">⟳</span>
                      ) : (
                        'img'
                      )}
                    </div>
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">
                    {item.filename ?? item.file.name}
                  </p>

                  {item.status === 'pending' && (
                    <p className="text-xs text-neutral-500 mt-0.5">Waiting...</p>
                  )}

                  {item.status === 'processing' && (
                    <div className="mt-1.5 h-1 bg-neutral-800 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full animate-pulse w-2/3" />
                    </div>
                  )}

                  {item.status === 'done' && item.compressedSize != null && (
                    <div className="mt-1">
                      <div className="flex items-center gap-2 text-xs text-neutral-500">
                        <span>{formatBytes(item.originalSize)}</span>
                        <span>→</span>
                        <span className="text-white">{formatBytes(item.compressedSize)}</span>
                        <span className="text-emerald-500 font-medium">{item.savings}% smaller</span>
                      </div>
                      <div className="mt-1.5 h-1 bg-neutral-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full transition-all"
                          style={{ width: '100%' }}
                        />
                      </div>
                    </div>
                  )}

                  {item.status === 'error' && (
                    <p className="text-xs text-red-400 mt-0.5 truncate">{item.error}</p>
                  )}
                </div>

                {/* Action */}
                <div className="flex-shrink-0">
                  {item.status === 'done' && (
                    <button
                      onClick={() => downloadFile(item)}
                      className="text-xs px-3 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 transition-colors"
                    >
                      Download
                    </button>
                  )}
                  {item.status === 'error' && (
                    <button
                      onClick={() => processFile(item)}
                      className="text-xs px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 border border-neutral-700 transition-colors"
                    >
                      Retry
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
