declare module 'pandoc-wasm-core' {
  export function createPandocInstance(wasm: BufferSource): Promise<{
    convert(
      options: Record<string, unknown>,
      stdin: string | null,
      files: Record<string, Blob | string>,
    ): Promise<{ stdout: string; stderr: string; files: Record<string, Blob | string> }>;
  }>;
}
declare module 'imagetracerjs' {
  const ImageTracer: { imagedataToSVG(data: ImageData, options?: Record<string, unknown>): string };
  export default ImageTracer;
}
declare module 'html-to-pdfmake' {
  export default function htmlToPdfmake(html: string, options?: Record<string, unknown>): unknown;
}
