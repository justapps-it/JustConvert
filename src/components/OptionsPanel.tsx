import { converterById } from '../core/registry';
import type { OptionSpec, Options, Step } from '../core/types';
import { loc, useI18n } from '../i18n';

interface Props {
  steps: Step[];
  values: Record<string, Options>;
  onChange(converter: string, key: string, value: Options[string]): void;
}

/** Options relevant to a route: each engine's options for the step it performs. */
export function routeOptions(steps: Step[]): { converter: string; spec: OptionSpec }[] {
  const out: { converter: string; spec: OptionSpec }[] = [];
  const seen = new Set<string>();
  for (const step of steps) {
    for (const spec of converterById.get(step.converter)?.options ?? []) {
      if (spec.to && !spec.to.includes(step.to)) continue;
      if (spec.from && !spec.from.includes(step.from)) continue;
      // Show each setting once (e.g. width), on the last step that uses it.
      const id = spec.key;
      if (seen.has(id)) {
        const i = out.findIndex((o) => o.spec.key === id);
        out.splice(i, 1);
      }
      seen.add(id);
      out.push({ converter: step.converter, spec });
    }
  }
  return out;
}

export function OptionsPanel({ steps, values, onChange }: Props) {
  const { lang } = useI18n();
  const list = routeOptions(steps);
  if (!list.length) return null;
  return (
    <div className="options">
      {list.map(({ converter, spec }) => {
        const v = values[converter]?.[spec.key] ?? spec.default;
        const id = `opt-${converter}-${spec.key}-${steps.length}`;
        const label = loc(spec.label, lang);
        return (
          <label key={`${converter}.${spec.key}`} className={`option option-${spec.type}`} htmlFor={id}>
            {spec.type === 'boolean' ? (
              <>
                <input id={id} type="checkbox" checked={v === true} onChange={(e) => onChange(converter, spec.key, e.target.checked)} />
                <span>{label}</span>
              </>
            ) : (
              <>
                <span className="option-label">
                  {label}
                  {spec.type === 'range' && <b>{` ${v}${spec.unit ?? ''}`}</b>}
                </span>
                {spec.type === 'select' ? (
                  <select id={id} value={String(v)} onChange={(e) => onChange(converter, spec.key, e.target.value)}>
                    {spec.choices?.map((c) => (
                      <option key={c.value} value={c.value}>
                        {loc(c.label, lang)}
                      </option>
                    ))}
                  </select>
                ) : spec.type === 'range' ? (
                  <input
                    id={id}
                    type="range"
                    min={spec.min}
                    max={spec.max}
                    step={spec.step}
                    value={Number(v)}
                    onChange={(e) => onChange(converter, spec.key, Number(e.target.value))}
                  />
                ) : (
                  <input
                    id={id}
                    type={spec.type === 'number' ? 'number' : 'text'}
                    min={spec.min}
                    max={spec.max}
                    value={String(v)}
                    placeholder={spec.hint ? loc(spec.hint, lang) : spec.unit}
                    onChange={(e) => onChange(converter, spec.key, e.target.value)}
                  />
                )}
              </>
            )}
          </label>
        );
      })}
    </div>
  );
}
