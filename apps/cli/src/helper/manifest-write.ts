/**
 * Server half of the manifest write endpoint (docs/studio.md §3): the only
 * place the Studio writes back into a Tool directory. The file is data the
 * user owns (a Tool's Manifest), so the write is confined to a Tool
 * directory directly under the opened Tools root.
 */

import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join, resolve, sep } from "node:path";
import { MANIFEST_FILENAME, parseManifest } from "mosaic/manifest-schema";

export class ManifestWriteError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function writeManifest(
  toolsRoot: string,
  toolName: string,
  manifest: unknown,
): Promise<string> {
  const root = resolve(toolsRoot);
  const toolDir = resolve(root, toolName);
  // The Tool name is one directory segment: reject separators outright, and
  // re-check the resolution so ".." (and any other traversal) can never land
  // outside the root.
  if (
    toolName.includes("/") ||
    toolName.includes("\\") ||
    !toolDir.startsWith(`${root}${sep}`)
  ) {
    throw new ManifestWriteError(
      400,
      `mosaic studio: tool name "${toolName}" does not name a Tool directory under the Tools root "${root}"`,
    );
  }
  if (!existsSync(join(toolDir, "tool.ts"))) {
    throw new ManifestWriteError(404, `mosaic studio: no Tool directory "${toolName}" under "${root}"`);
  }
  // The meta-schema is the one authority over what a manifest.json can be:
  // a body it rejects never reaches disk, and what lands is the parsed
  // (normalized) Manifest, so the file format stays idempotent.
  const parsed = parseManifest(manifest);
  if (!parsed.ok) {
    const detail = parsed.issues
      .map((issue) => (issue.path ? `${issue.path}: ${issue.message}` : issue.message))
      .join("; ");
    throw new ManifestWriteError(400, `mosaic studio: manifest.json rejected: ${detail}`);
  }
  const manifestPath = join(toolDir, MANIFEST_FILENAME);
  await writeFile(manifestPath, `${JSON.stringify(parsed.manifest, null, 2)}\n`, "utf8");
  return manifestPath;
}
