import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { load, pick, resolveToolsRoot, upsert, UsageError } from "../scripts/tools-root.ts";

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "blocks-tools-root-"));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

function makeToolsRoot(name: string): string {
  const root = join(dir, name);
  mkdirSync(root);
  return root;
}

describe("registry", () => {
  it("load: missing file behaves as an empty registry", () => {
    expect(load(join(dir, "registry.json"))).toEqual([]);
  });

  it("upsert: adds roots most-recent-first", () => {
    const path = join(dir, "registry.json");
    const a = join(dir, "tools-a");
    const b = join(dir, "tools-b");
    mkdirSync(a);
    mkdirSync(b);
    upsert(path, a);
    upsert(path, b);
    expect(load(path)).toEqual([b, a]);
  });

  it("upsert: re-opening a root moves it to the front without duplicating it", () => {
    const path = join(dir, "registry.json");
    const a = join(dir, "tools-a");
    const b = join(dir, "tools-b");
    mkdirSync(a);
    mkdirSync(b);
    upsert(path, a);
    upsert(path, b);
    upsert(path, a);
    expect(load(path)).toEqual([a, b]);
  });

  it("upsert: stores absolute paths only", () => {
    const path = join(dir, "registry.json");
    mkdirSync(join(dir, "tools-a"));
    process.chdir(dir);
    upsert(path, "tools-a");
    expect(load(path)).toEqual([resolve(dir, "tools-a")]);
  });

  it("load: prunes entries whose roots no longer exist and persists the prune", () => {
    const path = join(dir, "registry.json");
    const alive = join(dir, "tools-alive");
    const dead = join(dir, "tools-dead");
    mkdirSync(alive);
    writeFileSync(path, `${JSON.stringify([dead, alive])}\n`);

    expect(load(path)).toEqual([alive]);
    expect(JSON.parse(readFileSync(path, "utf8"))).toEqual([alive]);
  });

  it("pick: newest entry whose root still exists, pruning the stale ones", () => {
    const path = join(dir, "registry.json");
    const newest = join(dir, "tools-newest");
    const oldest = join(dir, "tools-oldest");
    mkdirSync(newest);
    mkdirSync(oldest);
    writeFileSync(path, `${JSON.stringify([newest, oldest])}\n`);
    expect(pick(path)).toEqual(newest);
    expect(JSON.parse(readFileSync(path, "utf8"))).toEqual([newest, oldest]);
  });

  it("pick: skips and prunes a dead newest entry, opening the next living one", () => {
    const path = join(dir, "registry.json");
    const newest = join(dir, "tools-newest");
    const oldest = join(dir, "tools-oldest");
    mkdirSync(oldest);
    writeFileSync(path, `${JSON.stringify([newest, oldest])}\n`);
    expect(pick(path)).toEqual(oldest);
    expect(JSON.parse(readFileSync(path, "utf8"))).toEqual([oldest]);
  });

  it("pick: empty registry yields undefined", () => {
    expect(pick(join(dir, "registry.json"))).toBeUndefined();
  });
});

describe("resolveToolsRoot", () => {
  it("explicit argument: resolves the root against cwd and registers it", () => {
    const registryPath = join(dir, "registry.json");
    makeToolsRoot("tools-a");
    const root = resolveToolsRoot(["tools-a"], dir, registryPath);
    expect(root).toBe(resolve(dir, "tools-a"));
    expect(load(registryPath)).toEqual([resolve(dir, "tools-a")]);
  });

  it("bare invocation: a cwd holding Tool directories opens the cwd itself", () => {
    const registryPath = join(dir, "registry.json");
    upsert(registryPath, makeToolsRoot("tools-registered"));
    mkdirSync(join(dir, "arc"));
    writeFileSync(join(dir, "arc", "tool.ts"), "");
    expect(resolveToolsRoot([], dir, registryPath)).toBe(dir);
    expect(load(registryPath)).toEqual([dir, resolve(dir, "tools-registered")]);
  });

  it("bare invocation: ./tools under the cwd wins when the cwd has no Tool directories", () => {
    const registryPath = join(dir, "registry.json");
    upsert(registryPath, makeToolsRoot("tools-registered"));
    mkdirSync(join(dir, "tools", "arc"), { recursive: true });
    writeFileSync(join(dir, "tools", "arc", "tool.ts"), "");
    expect(resolveToolsRoot([], dir, registryPath)).toBe(resolve(dir, "tools"));
  });

  it("bare invocation: an empty ./tools skeleton falls through to the registry head", () => {
    const registryPath = join(dir, "registry.json");
    upsert(registryPath, makeToolsRoot("tools-registered"));
    makeToolsRoot("tools");
    expect(resolveToolsRoot([], dir, registryPath)).toBe(resolve(dir, "tools-registered"));
  });

  it("bare invocation: opens the newest root in the registry", () => {
    const registryPath = join(dir, "registry.json");
    upsert(registryPath, makeToolsRoot("tools-old"));
    upsert(registryPath, makeToolsRoot("tools-new"));
    expect(resolveToolsRoot([], dir, registryPath)).toBe(resolve(dir, "tools-new"));
  });

  it("bare invocation with an empty registry: defaults to ./tools under cwd", () => {
    const registryPath = join(dir, "registry.json");
    makeToolsRoot("tools");
    const root = resolveToolsRoot([], dir, registryPath);
    expect(root).toBe(resolve(dir, "tools"));
    expect(load(registryPath)).toEqual([resolve(dir, "tools")]);
  });

  it("explicit argument: a path that does not exist is a usage error, never a dead registry entry", () => {
    const registryPath = join(dir, "registry.json");
    expect(() => resolveToolsRoot(["no-such-dir"], dir, registryPath)).toThrow(UsageError);
    expect(load(registryPath)).toEqual([]);
  });

  it("more than one argument is a usage error", () => {
    const registryPath = join(dir, "registry.json");
    expect(() => resolveToolsRoot(["tools-a", "tools-b"], dir, registryPath)).toThrow(UsageError);
  });
});
