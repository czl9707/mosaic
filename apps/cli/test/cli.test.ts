import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const appRoot = fileURLToPath(new URL("..", import.meta.url));
const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const tsx = join(appRoot, "node_modules", "tsx", "dist", "cli.mjs");
const cli = join(appRoot, "scripts", "main.ts");
// The rule fixtures are the Contract package's test assets; the CLI runs
// Tool directories from anywhere on disk.
const fixture = (name: string) => join(repoRoot, "libs", "contract", "test", "fixtures", name);

function run(args: string[]) {
  const res = spawnSync(process.execPath, [tsx, cli, ...args], { encoding: "utf8" });
  if (res.error) throw res.error;
  return { status: res.status ?? -1, stdout: res.stdout, stderr: res.stderr };
}

describe("blocks validate CLI", () => {
  it("exits 0 and prints OK for a valid Tool", () => {
    const res = run(["validate", fixture("valid-tool")]);
    expect(res.status).toBe(0);
    expect(res.stdout).toMatch(/OK/);
  });

  it("exits 1 and prints rules for a broken Tool", () => {
    const res = run(["validate", fixture("broken-r4-defaults")]);
    expect(res.status).toBe(1);
    expect(res.stdout).toMatch(/R4/);
    expect(res.stdout).toMatch(/\[speed\]/);
    expect(res.stdout).toMatch(/2 errors/);
  });

  it("--json prints the error array", () => {
    const res = run(["validate", fixture("broken-r6-banned"), "--json"]);
    expect(res.status).toBe(1);
    const errors = JSON.parse(res.stdout) as { rule: string; message: string }[];
    expect(Array.isArray(errors)).toBe(true);
    expect(errors.map((e) => e.rule)).toEqual(["R6", "R6"]);
  });

  it("exits 1 on a missing tool directory", () => {
    const res = run(["validate", fixture("no-such-tool")]);
    expect(res.status).toBe(1);
    expect(res.stdout).toMatch(/R1/);
  });

  it("prints usage and exits 2 with no arguments", () => {
    const res = run([]);
    expect(res.status).toBe(2);
    expect(res.stderr).toMatch(/usage/);
  });
});
