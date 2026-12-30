export async function gzipSize(source: string | Uint8Array): Promise<number> {
  const input = typeof source === "string" ? source : new Uint8Array(source);
  const compressed = new Blob([input]).stream().pipeThrough(new CompressionStream("gzip"));

  return (await new Response(compressed).arrayBuffer()).byteLength;
}
