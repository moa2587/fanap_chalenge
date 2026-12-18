import { useRef, useState, type FormEvent } from 'react';

interface Props {
  onSubmit: (file: File, now?: string) => void;
  loading: boolean;
}

export default function UploadForm({ onSubmit, loading }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [now, setNow] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!file) return;
    onSubmit(file, now ? `${now}:00Z` : undefined);
  }

  return (
    <form className="card upload" onSubmit={submit}>
      <div className="file-field">
        <label htmlFor="csv-upload">فایل CSV</label>
        <div className="file-picker">
          <input
            ref={fileInput}
            className="visually-hidden"
            id="csv-upload"
            data-testid="upload-input"
            type="file"
            accept=".csv,text/csv"
            aria-label="فایل CSV"
            tabIndex={-1}
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          <button type="button" onClick={() => fileInput.current?.click()}>
            انتخاب فایل
          </button>
          <span dir="auto" aria-live="polite">
            {file?.name ?? 'فایلی انتخاب نشده است'}
          </span>
        </div>
      </div>
      <div className="file-field">
        <label htmlFor="analysis-now">زمان مرجع تحلیل (UTC، اختیاری)</label>
        <input
          id="analysis-now"
          type="datetime-local"
          value={now}
          onChange={(e) => setNow(e.target.value)}
        />
      </div>
      <button type="submit" data-testid="analyze-button" disabled={!file || loading}>
        {loading ? 'در حال تحلیل...' : 'تحلیل پیام‌ها'}
      </button>
    </form>
  );
}
