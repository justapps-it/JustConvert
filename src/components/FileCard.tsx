import { useMemo, useState } from 'react';
import { FORMATS, getFormat } from '../core/formats';
import { converterById } from '../core/registry';
import { formatBytes, saveAll, saveFile } from '../download';
import { useI18n } from '../i18n';
import type { Item } from '../useQueue';
import { FormatPicker } from './FormatPicker';
import { OptionsPanel, routeOptions } from './OptionsPanel';

interface Props {
  item: Item;
  onTarget(id: string): void;
  onFormat(id: string): void;
  onOption(converter: string, key: string, value: string | number | boolean): void;
  onConvert(): void;
  onRemove(): void;
}

const CATEGORY_HUE: Record<string, number> = {
  image: 160, video: 280, audio: 330, document: 220, ebook: 30, spreadsheet: 140, presentation: 15,
  data: 190, archive: 45, font: 250, model: 300, subtitle: 200, text: 210, other: 0,
};

export function Badge({ format }: { format: string }) {
  const f = getFormat(format);
  return (
    <span className="badge" style={{ '--hue': CATEGORY_HUE[f.category] } as React.CSSProperties}>
      {(f.exts[0] && !f.exts[0].includes('.') ? f.exts[0] : f.id).toUpperCase().slice(0, 5)}
    </span>
  );
}

export function FileCard({ item, onTarget, onFormat, onOption, onConvert, onRemove }: Props) {
  const { t } = useI18n();
  const [showOptions, setShowOptions] = useState(false);
  const [editFormat, setEditFormat] = useState(false);
  const route = item.target ? item.routes.get(item.target) : undefined;
  const hasOptions = route ? routeOptions(route.steps).length > 0 : false;
  const allFormats = useMemo(
    () => new Map(FORMATS.filter((f) => f.id !== 'files').map((f) => [f.id, { steps: [], cost: 0 }])),
    [],
  );

  const download = route?.steps
    .map((s) => converterById.get(s.converter)?.downloadMB)
    .filter((n): n is number => Boolean(n))
    .reduce((a, b) => a + b, 0);

  const busy = item.status === 'running' || item.status === 'queued';
  const pct = item.progress === null ? null : Math.round(((item.step + item.progress) / Math.max(1, item.steps)) * 100);
  const totalOut = item.outputs.reduce((a, f) => a + f.data.length, 0);

  return (
    <li className={`card status-${item.status}`}>
      <div className="card-main">
        <Badge format={item.format} />
        <div className="card-info">
          <div className="card-name" title={item.file.name}>
            {item.file.name}
          </div>
          <div className="card-meta">
            {formatBytes(item.file.size)}
            {item.status !== 'reading' && (
              <>
                {' · '}
                <button type="button" className="link" onClick={() => setEditFormat((v) => !v)} title={t('changeFormat')}>
                  {getFormat(item.format).name}
                </button>
              </>
            )}
          </div>
        </div>

        <div className="card-actions">
          {item.status !== 'reading' && item.routes.size > 0 && (
            <FormatPicker
              routes={item.routes}
              value={item.target}
              sourceCategory={getFormat(item.format).category}
              onChange={onTarget}
              label="→"
            />
          )}
          {item.status === 'done' ? (
            <button type="button" className="btn primary" onClick={() => saveAll(item.outputs, `${item.file.name}.zip`)}>
              {t('download')}
            </button>
          ) : (
            <button
              type="button"
              className="btn primary"
              disabled={!item.target || busy || item.status === 'reading'}
              onClick={onConvert}
            >
              {item.status === 'error' ? t('retry') : t('convert')}
            </button>
          )}
          <button type="button" className="icon-btn" onClick={onRemove} aria-label={t('remove')} title={t('remove')}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>

      {editFormat && (
        <div className="card-row">
          <span className="muted">{t('changeFormat')}</span>
          <FormatPicker
            routes={allFormats}
            value={item.format}
            onChange={(f) => {
              onFormat(f);
              setEditFormat(false);
            }}
          />
        </div>
      )}

      {item.status !== 'reading' && !item.routes.size && <div className="card-row muted">{t('noRoute')}</div>}

      {route && (item.status === 'idle' || item.status === 'error') && (
        <div className="card-row route">
          <span className="route-path">
            {[item.format, ...route.steps.map((s) => s.to)].map((f, i) => (
              <span key={i} className="route-node">
                {i > 0 && <span className="arrow">→</span>}
                {(getFormat(f).exts[0] ?? f).toUpperCase()}
              </span>
            ))}
          </span>
          {download ? <span className="muted small">{t('engineSize', { n: download })}</span> : null}
          {hasOptions && (
            <button type="button" className="link" onClick={() => setShowOptions((v) => !v)} aria-expanded={showOptions}>
              {t('options')} {showOptions ? '▴' : '▾'}
            </button>
          )}
        </div>
      )}

      {route && showOptions && (item.status === 'idle' || item.status === 'error') && (
        <OptionsPanel steps={route.steps} values={item.options} onChange={onOption} />
      )}

      {busy && (
        <div className="progress-wrap" aria-live="polite">
          <div className="progress">
            <div className={`bar ${pct === null ? 'indeterminate' : ''}`} style={{ width: pct === null ? undefined : `${pct}%` }} />
          </div>
          <span className="small muted">
            {item.status === 'queued'
              ? t('queued')
              : item.phase === 'download'
                ? t('downloading')
                : `${t('converting')}${item.steps > 1 ? ` (${item.step + 1}/${item.steps})` : ''}`}
            {pct !== null && item.status === 'running' ? ` · ${pct}%` : ''}
          </span>
        </div>
      )}

      {item.status === 'error' && <div className="card-row error">{item.error}</div>}

      {item.status === 'done' && (
        <div className="outputs">
          {item.outputs.length > 1 && (
            <div className="small muted">
              {item.outputs.length} {t('outputs')} · {formatBytes(totalOut)}
            </div>
          )}
          <ul>
            {item.outputs.slice(0, 50).map((f, i) => (
              <li key={i}>
                <button type="button" className="link" onClick={() => saveFile(f)}>
                  {f.name}
                </button>
                <span className="small muted">{formatBytes(f.data.length)}</span>
              </li>
            ))}
            {item.outputs.length > 50 && <li className="small muted">+{item.outputs.length - 50}</li>}
          </ul>
        </div>
      )}
    </li>
  );
}
