export type Localized = { en: string; it: string };

export interface FileData {
  name: string;
  data: Uint8Array;
  /** Format id of `data`, when known. */
  format?: string;
}

export type OptionValue = string | number | boolean;
export type Options = Record<string, OptionValue>;

export interface OptionSpec {
  key: string;
  label: Localized;
  type: 'range' | 'number' | 'select' | 'boolean' | 'text';
  default: OptionValue;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  choices?: { value: string; label: Localized | string }[];
  /** Placeholder / help for text fields. */
  hint?: Localized;
  /** Show only when converting to (or from) these formats. */
  to?: string[];
  from?: string[];
}

export interface ConvertRequest {
  file: FileData;
  from: string;
  to: string;
  options: Options;
}

export interface EngineContext {
  progress(fraction: number | null, message?: string): void;
  /** Load a vendored asset (reassembled if split). */
  asset(path: string): Promise<Uint8Array>;
  /** URL of a vendored asset usable by fetch/import. */
  assetUrl(path: string): Promise<string>;
}

export interface EngineModule {
  convert(req: ConvertRequest, ctx: EngineContext): Promise<FileData[]>;
}

export interface Edge {
  from: string[] | '*';
  to: string[];
  /** Overrides the converter's cost for this edge. */
  cost?: number;
}

export interface Converter {
  id: string;
  name: string;
  /** Where the engine runs. Worker keeps the UI responsive. */
  runtime: 'worker' | 'main';
  cost: number;
  edges: Edge[];
  options?: OptionSpec[];
  /** Approx. size of the first download, for the UI. */
  downloadMB?: number;
  load(): Promise<EngineModule>;
}

export interface Step {
  converter: string;
  from: string;
  to: string;
}
