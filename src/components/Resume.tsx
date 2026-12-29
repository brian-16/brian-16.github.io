/**
 * Resume viewer.
 *
 * Default: the static file at public/resume.pdf (served as `${BASE_URL}resume.pdf`).
 * Upload:  a PDF picked or dropped here is previewed from a temporary object URL.
 *          Dev only (`npm run dev`): the control is left out of production builds,
 *          so visitors to the live site only see the published resume.
 *
 * ⚠️ Uploads never leave the browser: they live only in this tab and vanish on
 * reload. To publish a resume, save it as public/resume.pdf before
 * `npm run build` / deploying (or wire this up to a backend / storage bucket).
 */
import { useEffect, useRef, useState, type DragEvent } from 'react';
import { site } from '../config';
import { Container, PixelButton, SectionTitle, StonePlaque } from './ui';

interface Upload { url: string; name: string; size: number }
type DefaultState = 'checking' | 'present' | 'missing';

/** The upload/preview tool is for you while developing, not for visitors. */
const SHOW_UPLOAD = import.meta.env.DEV;

const formatSize = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);
const isPdf = (f: File) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);

/** Is the static resume actually there? Dev servers answer missing files with index.html, so check the type too. */
function useDefaultResume(src: string): DefaultState {
  const [state, setState] = useState<DefaultState>('checking');
  useEffect(() => {
    let alive = true;
    fetch(src, { method: 'HEAD', cache: 'no-store' })
      .then((r) => alive && setState(r.ok && (r.headers.get('content-type') ?? '').includes('pdf') ? 'present' : 'missing'))
      .catch(() => alive && setState('missing'));
    return () => { alive = false; };
  }, [src]);
  return state;
}

export function Resume() {
  const { resumeSrc, resumeFilename } = site;
  const defaultState = useDefaultResume(resumeSrc);
  const [upload, setUpload] = useState<Upload | null>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // revoke whatever object URL is current when it is replaced or the section unmounts
  const uploadRef = useRef<Upload | null>(null);
  uploadRef.current = upload;
  useEffect(() => () => { if (uploadRef.current) URL.revokeObjectURL(uploadRef.current.url); }, []);

  const take = (file: File | undefined) => {
    if (!file) return;
    if (!isPdf(file)) { setError(`${file.name} isn't a PDF.`); return; }
    setError('');
    setUpload((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return { url: URL.createObjectURL(file), name: file.name, size: file.size };
    });
  };

  const reset = () => {
    setUpload((prev) => { if (prev) URL.revokeObjectURL(prev.url); return null; });
    setError('');
    if (inputRef.current) inputRef.current.value = '';
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    take(e.dataTransfer.files[0]);
  };

  const url = upload?.url ?? (defaultState === 'present' ? resumeSrc : null);

  return (
    <section id="resume" className="py-12">
      <Container>
        <SectionTitle index="02" seed={17}>RESUME</SectionTitle>
        <StonePlaque seed={33} className="p-5 sm:p-6">
          {/* status + actions */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <p className="min-w-0 text-[20px] leading-tight text-lotus">
              {upload ? (
                <>
                  <span className="mr-2 border border-ink bg-koi px-1.5 py-1 align-middle font-pixel text-[8px] leading-none text-ink">LOCAL</span>
                  <span className="break-all text-cream">{upload.name}</span>
                  <span className="text-stone"> · {formatSize(upload.size)}</span>
                </>
              ) : defaultState === 'present' ? (
                <>
                  <span className="mr-2 border border-ink bg-moss px-1.5 py-1 align-middle font-pixel text-[8px] leading-none text-ink">PDF</span>
                  <span className="text-cream">{resumeFilename}</span>
                </>
              ) : defaultState === 'checking' ? (
                <span className="text-stone">Looking for resume.pdf…</span>
              ) : (
                <span className="text-stone">No resume published yet.</span>
              )}
            </p>
            <div className="flex flex-wrap gap-2.5">
              <PixelButton href={url ?? undefined} size="sm" variant="foam" external>OPEN IN NEW TAB</PixelButton>
              <PixelButton href={url ?? undefined} download={upload?.name ?? resumeFilename} size="sm" variant="cream">DOWNLOAD</PixelButton>
              {upload && <PixelButton onClick={reset} size="sm">RESET TO DEFAULT</PixelButton>}
            </div>
          </div>

          {/* preview */}
          {url ? (
            <object
              key={url}
              data={url}
              type="application/pdf"
              aria-label={upload ? `Preview of ${upload.name}` : 'Resume preview'}
              className="block h-[min(78vh,880px)] w-full border border-ink bg-ink"
            >
              <div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center text-[20px] text-lotus">
                This browser can't show PDFs inline.
                <PixelButton href={url} size="sm" variant="foam" external>OPEN IN NEW TAB</PixelButton>
              </div>
            </object>
          ) : (
            <div className="flex min-h-[160px] items-center justify-center border border-ink bg-[rgba(11,31,26,0.55)] p-6 text-center text-[20px] text-stone">
              {defaultState === 'checking' ? '…' : SHOW_UPLOAD ? 'The resume will show here once public/resume.pdf is added.' : 'Resume coming soon.'}
            </div>
          )}

          {/* upload: file picker + dropzone (dev only) */}
          {SHOW_UPLOAD && (<>
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={`mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border border-dashed px-4 py-3 transition-colors duration-100 ease-[steps(2)] ${
              dragging ? 'border-foam bg-[rgba(127,216,201,0.14)]' : 'border-foam/35'
            }`}
          >
            <input
              ref={inputRef}
              id="resume-upload"
              type="file"
              accept="application/pdf,.pdf"
              tabIndex={-1}
              aria-label="Upload a PDF resume to preview"
              className="sr-only"
              onChange={(e) => take(e.target.files?.[0])}
            />
            <PixelButton onClick={() => inputRef.current?.click()} size="sm">UPLOAD PDF</PixelButton>
            <span className="text-[19px] text-foam">{dragging ? 'Drop it.' : 'or drop a PDF here to preview it'}</span>
            {error && <span role="alert" className="text-[19px] text-koi">{error}</span>}
          </div>
          <p className="mt-2 text-[17px] leading-snug text-stone">
            Uploads stay in this browser tab only: nothing is sent anywhere and they're gone on reload.
            To publish, save the file as <code className="text-foam">public/resume.pdf</code> before building.
            (Only shown in dev mode; the live site hides this upload tool.)
          </p>
          </>)}
        </StonePlaque>
      </Container>
    </section>
  );
}
