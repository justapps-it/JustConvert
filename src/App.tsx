import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORY_ORDER, FORMATS } from './core/formats';
import type { Route } from './core/graph';
import { saveAll, saveBlob } from './download';
import { Badge, FileCard } from './components/FileCard';
import { FormatPicker } from './components/FormatPicker';
import { CATEGORY_NAMES, I18nContext, detectLang, loc, translator, type Lang } from './i18n';
import { useQueue } from './useQueue';

const REPO = 'https://github.com/justapps-it/JustConvert';
const DONATE = import.meta.env.VITE_DONATE_URL as string | undefined;

type Theme = 'light' | 'dark' | 'auto';

function readPref<T extends string>(key: string, fallback: T): T {
  try {
    return (localStorage.getItem(key) as T) || fallback;
  } catch {
    return fallback;
  }
}
function writePref(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage blocked */
  }
}

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
}

export default function App() {
  const [lang, setLangState] = useState<Lang>(detectLang);
  const t = useMemo(() => translator(lang), [lang]);
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    writePref('jc-lang', l);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = `JustConvert — ${translator(lang)('tagline')}`;
  }, [lang]);

  const [theme, setTheme] = useState<Theme>(() => readPref<Theme>('jc-theme', 'auto'));
  useEffect(() => {
    if (theme === 'auto') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
    writePref('jc-theme', theme);
  }, [theme]);
  const toggleTheme = () => {
    const dark = theme === 'dark' || (theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    setTheme(dark ? 'light' : 'dark');
  };

  const q = useQueue();
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);

  // Drag & drop anywhere on the page.
  useEffect(() => {
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files');
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth.current++;
      setDragging(true);
    };
    const over = (e: DragEvent) => hasFiles(e) && e.preventDefault();
    const leave = () => {
      dragDepth.current = Math.max(0, dragDepth.current - 1);
      if (!dragDepth.current) setDragging(false);
    };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth.current = 0;
      setDragging(false);
      const files = Array.from(e.dataTransfer?.files ?? []);
      if (files.length) q.addFiles(files);
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
    };
  }, [q.addFiles]);

  // Paste files (or text) from the clipboard.
  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('input, textarea, [contenteditable]')) return;
      const files = Array.from(e.clipboardData?.files ?? []);
      if (files.length) {
        e.preventDefault();
        q.addFiles(files.map((f, i) => (f.name === 'image.png' ? new File([f], `pasted-${Date.now()}-${i}.png`, { type: f.type }) : f)));
        return;
      }
      const text = e.clipboardData?.getData('text/plain');
      if (text) {
        e.preventDefault();
        q.addFiles([new File([text], `pasted-${Date.now()}.txt`, { type: 'text/plain' })]);
      }
    };
    window.addEventListener('paste', paste);
    return () => window.removeEventListener('paste', paste);
  }, [q.addFiles]);

  // Files shared from other apps (PWA share target) or opened via file handler.
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.has('share')) {
      history.replaceState(null, '', location.pathname);
      (async () => {
        try {
          const cache = await caches.open('justconvert-share');
          const keys = await cache.keys();
          const files: File[] = [];
          for (const req of keys) {
            const res = await cache.match(req);
            if (!res) continue;
            const name = decodeURIComponent(res.headers.get('x-file-name') ?? 'shared');
            files.push(new File([await res.blob()], name, { type: res.headers.get('content-type') ?? '' }));
            await cache.delete(req);
          }
          if (files.length) q.addFiles(files);
        } catch {
          /* nothing shared */
        }
      })();
    }
    const lq = (window as unknown as { launchQueue?: { setConsumer(cb: (p: { files: FileSystemFileHandle[] }) => void): void } })
      .launchQueue;
    lq?.setConsumer(async ({ files }) => {
      if (files?.length) q.addFiles(await Promise.all(files.map((h) => h.getFile())));
    });
  }, [q.addFiles]);

  // PWA install prompt.
  const [installEvent, setInstallEvent] = useState<InstallPrompt | null>(null);
  useEffect(() => {
    const h = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as InstallPrompt);
    };
    window.addEventListener('beforeinstallprompt', h);
    return () => window.removeEventListener('beforeinstallprompt', h);
  }, []);

  // Batch helpers.
  const idle = q.items.filter((i) => i.status === 'idle' || i.status === 'error');
  const commonRoutes = useMemo(() => {
    const ready = q.items.filter((i) => i.status !== 'reading' && i.routes.size);
    if (ready.length < 2) return undefined;
    const common = new Map<string, Route>(ready[0].routes);
    for (const it of ready.slice(1)) for (const k of [...common.keys()]) if (!it.routes.has(k)) common.delete(k);
    return common;
  }, [q.items]);
  const commonTarget = useMemo(() => {
    const targets = new Set(q.items.map((i) => i.target));
    return targets.size === 1 ? [...targets][0] : undefined;
  }, [q.items]);
  const done = q.items.filter((i) => i.status === 'done');
  const busy = q.items.some((i) => i.status === 'running' || i.status === 'queued');
  const allOutputs = done.flatMap((i) => i.outputs);
  const pdfOutputs = allOutputs.filter((f) => f.format === 'pdf' || f.name.toLowerCase().endsWith('.pdf'));

  const mergePdf = async () => {
    const { mergePdfs } = await import('./engines/pdflib');
    const data = await mergePdfs(pdfOutputs.map((f) => f.data));
    saveBlob(new Blob([data as BlobPart], { type: 'application/pdf' }), 'justconvert-merged.pdf');
  };

  const formatCount = FORMATS.filter((f) => f.id !== 'files' && f.id !== 'bin').length;

  return (
    <I18nContext.Provider value={{ lang, t, setLang }}>
      <div className={`app ${dragging ? 'dragging' : ''}`}>
        <header className="top">
          <a className="brand" href="/" aria-label="JustConvert">
            <Logo />
            <span>
              <b>just</b>Convert
            </span>
          </a>
          <nav className="top-actions">
            {installEvent && (
              <button type="button" className="btn ghost small" onClick={() => installEvent.prompt().then(() => setInstallEvent(null))}>
                {t('install')}
              </button>
            )}
            <button
              type="button"
              className="icon-btn"
              onClick={() => setLang(lang === 'it' ? 'en' : 'it')}
              aria-label={t('language')}
              title={t('language')}
            >
              <span className="lang">{lang === 'it' ? 'EN' : 'IT'}</span>
            </button>
            <button type="button" className="icon-btn" onClick={toggleTheme} aria-label={t('theme')} title={t('theme')}>
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z" fill="currentColor" />
              </svg>
            </button>
            <a className="icon-btn" href={REPO} target="_blank" rel="noreferrer" aria-label="GitHub" title="GitHub">
              <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"
                />
              </svg>
            </a>
          </nav>
        </header>

        <main>
          <section className="hero">
            <h1>{t('tagline')}</h1>
            <p className="lead">{t('subtitle')}</p>
          </section>

          <section
            className={`drop ${q.items.length ? 'compact' : ''}`}
            onClick={() => fileInput.current?.click()}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileInput.current?.click()}
            role="button"
            tabIndex={0}
            aria-label={t('browse')}
          >
            <input
              ref={fileInput}
              type="file"
              multiple
              hidden
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []);
                if (files.length) q.addFiles(files);
                e.target.value = '';
              }}
            />
            <div className="drop-icon" aria-hidden="true">
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 16V4M7 9l5-5 5 5" />
                <path d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
              </svg>
            </div>
            <div className="drop-text">
              <strong>{t('drop')}</strong> {t('dropOr')} <span className="link">{t('browse')}</span>
            </div>
            {!q.items.length && <div className="drop-hint">{t('dropHint')}</div>}
          </section>

          {q.items.length > 0 && (
            <section className="queue">
              {(q.items.length > 1 || done.length > 0) && (
                <div className="toolbar">
                  {commonRoutes && commonRoutes.size > 0 && (
                    <div className="toolbar-group">
                      <span className="muted">{t('allTo')}</span>
                      <FormatPicker
                        routes={commonRoutes}
                        value={commonTarget}
                        onChange={(to) => q.items.forEach((i) => i.routes.has(to) && q.setTarget(i.id, to))}
                      />
                    </div>
                  )}
                  <div className="toolbar-group end">
                    {busy && (
                      <button type="button" className="btn ghost" onClick={q.cancel}>
                        {t('cancel')}
                      </button>
                    )}
                    {idle.filter((i) => i.target).length > 1 && (
                      <button type="button" className="btn primary" onClick={() => q.convert()}>
                        {t('convertAll')}
                      </button>
                    )}
                    {pdfOutputs.length > 1 && (
                      <button type="button" className="btn ghost" onClick={mergePdf}>
                        {t('mergePdf')}
                      </button>
                    )}
                    {allOutputs.length > 1 && (
                      <button type="button" className="btn ghost" onClick={() => saveAll(allOutputs)}>
                        {t('downloadAll')}
                      </button>
                    )}
                    <button type="button" className="btn ghost" onClick={q.clear}>
                      {t('clear')}
                    </button>
                  </div>
                </div>
              )}
              <ul className="cards">
                {q.items.map((item) => (
                  <FileCard
                    key={item.id}
                    item={item}
                    onTarget={(to) => q.setTarget(item.id, to)}
                    onFormat={(f) => q.setFormat(item.id, f)}
                    onOption={(c, k, v) => q.setOption(item.id, c, k, v)}
                    onConvert={() => q.convert([item.id])}
                    onRemove={() => q.remove(item.id)}
                  />
                ))}
              </ul>
            </section>
          )}

          <p className="privacy">
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5l8-3z" fill="currentColor" />
            </svg>
            {t('privacy')}
          </p>

          <section className="how">
            <h2>{t('howTitle')}</h2>
            <ol>
              {(['1', '2', '3'] as const).map((n) => (
                <li key={n}>
                  <span className="num">{n}</span>
                  <h3>{t(`how${n}t`)}</h3>
                  <p>{t(`how${n}`)}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="catalog">
            <h2>{t('formatsTitle')}</h2>
            <p className="muted">{t('formatsCount', { n: formatCount })}</p>
            <div className="catalog-grid">
              {CATEGORY_ORDER.filter((c) => c !== 'other').map((cat) => {
                const list = FORMATS.filter((f) => f.category === cat && f.id !== 'files');
                return (
                  <details key={cat} className="catalog-cat">
                    <summary>
                      <span>{loc(CATEGORY_NAMES[cat], lang)}</span>
                      <span className="muted small">{list.length}</span>
                    </summary>
                    <div className="catalog-list">
                      {list.map((f) => (
                        <span key={f.id} className="catalog-item" title={f.exts.map((e) => '.' + e).join(' ')}>
                          <Badge format={f.id} />
                          {f.name}
                        </span>
                      ))}
                    </div>
                  </details>
                );
              })}
            </div>
          </section>
        </main>

        <footer className="foot">
          <div>
            {t('madeBy')}{' '}
            <a href="https://justapps.it" target="_blank" rel="noreferrer">
              justapps
            </a>{' '}
            · {t('openSource')},{' '}
            <a href={REPO} target="_blank" rel="noreferrer">
              {t('license')}
            </a>
            {DONATE && (
              <>
                {' · '}
                <a href={DONATE} target="_blank" rel="noreferrer">
                  {t('donate')} ♥
                </a>
              </>
            )}
          </div>
          <div className="muted small">
            FFmpeg · ImageMagick · Pandoc · PDF.js · libarchive · SheetJS · three.js
          </div>
        </footer>

        {dragging && (
          <div className="drag-overlay" aria-hidden="true">
            <div>{t('dropActive')}</div>
          </div>
        )}
      </div>
    </I18nContext.Provider>
  );
}

function Logo() {
  return (
    <svg width="32" height="32" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--accent)" />
          <stop offset="1" stopColor="var(--accent-2)" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#lg)" />
      <path d="M18 26h22l-6-6M46 38H24l6 6" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

