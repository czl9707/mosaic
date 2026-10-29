/**
 * Client half of the manifest write endpoint (tools-root-plugin.ts): one POST
 * per committed panel edit, no debounce — the write lands as the user commits
 * it. The server answers non-2xx with `{ error }`; that message is what the
 * panel toasts.
 */

export async function saveManifest(toolName: string, manifest: unknown): Promise<void> {
  const res = await fetch(`/mosaic/manifest?tool=${encodeURIComponent(toolName)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(manifest, null, 2),
  });
  if (!res.ok) {
    const body = (await res.json()) as { error?: string };
    throw new Error(body.error ?? `mosaic studio: ${res.status} writing manifest.json`);
  }
}
