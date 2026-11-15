import { useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORY_ORDER, getFormat, type Category } from '../core/formats';
import type { Route } from '../core/graph';
import { CATEGORY_NAMES, loc, useI18n } from '../i18n';

interface Props {
  routes: Map<string, Route>;
  value?: string;
  sourceCategory?: Category;
  onChange(id: string): void;
  label?: string;
}

const POPULAR = ['pdf', 'png', 'jpg', 'webp', 'mp4', 'mp3', 'docx', 'zip', 'gif', 'txt', 'xlsx', 'json', 'html', 'wav', 'csv'];

export function FormatPicker({ routes, value, sourceCategory, onChange, label }: Props) {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    setTimeout(() => input.current?.focus(), 0);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^\./, '');
    const list = [...routes.entries()]
      .map(([id, route]) => ({ id, route, f: getFormat(id) }))
      .filter(({ id, f }) =>
        !q || id.includes(q) || f.name.toLowerCase().includes(q) || f.exts.some((e) => e.includes(q)),
      )
      .sort((a, b) => {
        // Exact extension hits first when searching.
        if (q) {
          const ea = a.f.exts.includes(q) || a.id === q ? 0 : 1;
          const eb = b.f.exts.includes(q) || b.id === q ? 0 : 1;
          if (ea !== eb) return ea - eb;
        }
        const pa = POPULAR.indexOf(a.id);
        const pb = POPULAR.indexOf(b.id);
        if (pa !== pb) return (pa < 0 ? 99 : pa) - (pb < 0 ? 99 : pb);
        return a.route.cost - b.route.cost || a.f.name.localeCompare(b.f.name);
      });
    // Category of an exact search hit first, then the source's own category.
    const exact = q ? list.find((x) => x.id === q || x.f.exts.includes(q))?.f.category : undefined;
    const first = exact ?? sourceCategory;
    const order = [...CATEGORY_ORDER].sort((a, b) => (a === first ? -1 : b === first ? 1 : 0));
    return order
      .map((cat) => ({ cat, items: list.filter((x) => x.f.category === cat) }))
      .filter((g) => g.items.length);
  }, [routes, query, sourceCategory]);

  const flat = groups.flatMap((g) => g.items);
  useEffect(() => setActive(0), [query]);

  const choose = (id: string) => {
    onChange(id);
    setOpen(false);
    setQuery('');
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(flat.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter' && flat[active]) {
      e.preventDefault();
      choose(flat[active].id);
    } else if (e.key === 'Escape') setOpen(false);
  };

  useEffect(() => {
    root.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const current = value ? getFormat(value) : undefined;
  let index = 0;
  return (
    <div className="picker" ref={root}>
      <button
        type="button"
        className={`picker-button ${current ? 'has-value' : ''}`}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={!routes.size}
      >
        {label && <span className="picker-label">{label}</span>}
        <span className="picker-value">{current ? current.exts[0]?.toUpperCase() || current.name : t('chooseFormat')}</span>
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
      {open && (
        <div className="picker-pop" role="dialog">
          <input
            ref={input}
            className="picker-search"
            placeholder={t('search')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKey}
            aria-label={t('search')}
          />
          <div className="picker-list" role="listbox">
            {!groups.length && <div className="picker-empty">{t('noMatch')}</div>}
            {groups.map((g) => (
              <div key={g.cat} className="picker-group">
                <div className="picker-cat">{loc(CATEGORY_NAMES[g.cat], lang)}</div>
                <div className="picker-grid">
                  {g.items.map(({ id, route, f }) => {
                    const i = index++;
                    const via = route.steps.slice(0, -1).map((s) => getFormat(s.to).exts[0]?.toUpperCase() ?? s.to);
                    return (
                      <button
                        key={id}
                        type="button"
                        role="option"
                        aria-selected={id === value}
                        data-index={i}
                        className={`picker-item ${i === active ? 'active' : ''} ${id === value ? 'selected' : ''}`}
                        onMouseEnter={() => setActive(i)}
                        onClick={() => choose(id)}
                        title={`${f.name}${via.length ? ` — ${t('via')} ${via.join(' → ')}` : ''}`}
                      >
                        <span className="ext">{id === 'files' ? '📂' : (f.exts[0] ?? id).toUpperCase()}</span>
                        <span className="name">{id === 'files' ? (lang === 'it' ? 'Estrai' : 'Extract') : f.name}</span>
                        {via.length > 0 && <span className="via">{t('via')} {via.join('→')}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
