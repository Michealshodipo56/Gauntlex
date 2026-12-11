import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CommandExitError, Sandbox, TimeoutError } from "e2b";
import { runShellSession, runShellTest, shellLimits, validateShellCourse } from "./shellcourse.mjs";

const pytestWheelDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "../wheels");

export const limits = Object.freeze({
  maxFiles: 20,
  maxFileBytes: 100_000,
  maxRequestBytes: 200_000,
  maxOutputBytes: 128_000,
});

const commands = Object.freeze({
  go: { run: "go run ./*.go", test: "go test ./..." },
  javascript: { run: "node main.js", test: "npm test --silent" },
  // The sandbox's global TypeScript 7 launcher is extensionless under an ESM
  // package, which Node 20 cannot execute. Its .js compiler entry point works.
  typescript: { run: "tsx main.ts", test: 'node "$(npm root -g)/typescript/lib/tsc.js" --strict --noEmit --skipLibCheck main.ts && tsx main.ts' },
  python: { run: "python3 main.py", test: "python3 -m pytest tests -q --tb=no -p no:cacheprovider" },
  rust: { run: "rustc main.rs -o /tmp/gauntlex-app && /tmp/gauntlex-app", test: "cargo test" },
  shell: { run: "sh main.sh", test: "sh ./run_tests.sh" },
  c: { run: "gcc -Wall -Wextra -Werror ./*.c -o /tmp/gauntlex-app && /tmp/gauntlex-app", test: "sh ./run_tests.sh" },
  cpp: { run: "g++ -Wall -Wextra -Werror ./*.cpp -o /tmp/gauntlex-app && /tmp/gauntlex-app" },
  java: { run: "javac ./*.java && java Main" },
  dart: { run: "dart run main.dart" },
  solidity: { run: "solcjs --bin main.sol" },
  html: { run: "html-validate main.html" },
  css: { run: "postcss main.css --no-map" },
  sql: { run: "sqlite3 :memory: < main.sql" },
  ruby: { run: "ruby main.rb" },
  php: { run: "php main.php" },
  lua: { run: "lua5.4 main.lua" },
  perl: { run: "perl main.pl" },
});

const validPath = (name) => {
  if (typeof name !== "string" || name.length === 0 || name.length > 120 || name.includes("\0") || name.startsWith("/")) return false;
  const parts = name.replaceAll("\\", "/").split("/");
  return !parts.some((part) => part === "" || part === "." || part === "..");
};

export function validateSubmission(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("request body must be an object");
  if (!commands[input.language]) throw new Error(`unsupported language ${JSON.stringify(input.language)}`);
  if (input.mode !== "run" && input.mode !== "test") throw new Error("mode must be run or test");
  let command = commands[input.language][input.mode];
  if (!command) throw new Error(`no ${input.mode} command configured for language ${JSON.stringify(input.language)}`);
  if (!input.files || typeof input.files !== "object" || Array.isArray(input.files)) throw new Error("files must be an object");
  const entries = Object.entries(input.files);
  if (entries.length === 0 || entries.length > limits.maxFiles) throw new Error(`submission must contain 1-${limits.maxFiles} files`);

  let total = 0;
  for (const [name, content] of entries) {
    if (!validPath(name)) throw new Error("invalid source file path");
    if (typeof content !== "string") throw new Error("source file content must be text");
    const bytes = Buffer.byteLength(content);
    if (bytes > limits.maxFileBytes) throw new Error("source file is too large");
    total += bytes;
  }
  if (total > limits.maxRequestBytes) throw new Error("submission is too large");
  if (input.language === "python" && input.mode === "run") {
    const file = input.runFile || "main.py";
    if (!validPath(file) || !file.endsWith(".py") || !Object.hasOwn(input.files, file)) throw new Error("run file must be a submitted Python file");
    const args = input.args ?? [];
    if (!Array.isArray(args) || args.length > 32 || args.some(arg => typeof arg !== "string" || arg.length > 4000 || arg.includes("\0"))) throw new Error("invalid program arguments");
    if (input.stdin !== undefined && (typeof input.stdin !== "string" || Buffer.byteLength(input.stdin) > 100_000)) throw new Error("invalid program input");
    const quote = value => `'${value.replaceAll("'", "'\\''")}'`;
    command = ["python3", file, ...args].map(quote).join(" ");
    if (input.stdin) command += " < /tmp/gauntlex-stdin.data";
  }
  return { entries, command };
}

function truncate(value) {
  const data = Buffer.from(value ?? "", "utf8");
  if (data.length <= limits.maxOutputBytes) return data.toString("utf8");
  return `${data.subarray(0, limits.maxOutputBytes).toString("utf8")}\n[output truncated]`;
}

async function runCommand(sandbox, command, options) {
  try {
    return await sandbox.commands.run(command, options);
  } catch (error) {
    if (error instanceof CommandExitError) return error;
    throw error;
  }
}

// Older gauntlex-runtime images have Python but not pytest. Install the pinned
// wheels into the sandbox so formal checks can run without outbound network.
async function ensurePytest(sandbox) {
  const probe = await runCommand(sandbox, "python3 -m pytest --version", { cwd: "/tmp", timeoutMs: 8_000 });
  if (probe.exitCode === 0) return {};
  let names = [];
  try {
    names = (await readdir(pytestWheelDir)).filter((name) => name.endsWith(".whl"));
  } catch {
    names = [];
  }
  if (names.length === 0) throw new Error("pytest is not available in the execution runtime");
  const files = await Promise.all(names.map(async (name) => {
    const data = await readFile(path.join(pytestWheelDir, name));
    return {
      path: `/tmp/gauntlex-wheels/${name}`,
      data: data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
    };
  }));
  await sandbox.files.write(files);
  const install = await runCommand(
    sandbox,
    "python3 -m pip install --disable-pip-version-check --no-index --find-links /tmp/gauntlex-wheels --target /tmp/gauntlex-py pytest==8.4.2",
    { cwd: "/tmp", timeoutMs: 20_000 },
  );
  if (install.exitCode !== 0) {
    throw new Error(`could not install pytest: ${String(install.stderr || install.stdout || "").slice(0, 500)}`);
  }
  return { PYTHONPATH: "/tmp/gauntlex-py" };
}

export function createExecutor({
  apiKey,
  template = "base",
  sandboxTimeoutMs = 30_000,
  commandTimeoutMs = 10_000,
  sandboxFactory = (selectedTemplate, options) => Sandbox.create(selectedTemplate, options),
} = {}) {
  if (!apiKey) throw new Error("E2B_API_KEY is required");
  if (!template) throw new Error("E2B_TEMPLATE_ID is required");

  async function openSandbox(input, timeoutMs) {
    const options = { apiKey, timeoutMs, allowInternetAccess: false, metadata: { app: "gauntlex", mode: input.mode, language: input.language } };
    try {
      return await sandboxFactory(template, options);
    } catch (err) {
      const msg = String(err?.message || "").toLowerCase();
      if (template !== "base" && (msg.includes("template") || msg.includes("not found") || msg.includes("does not exist") || msg.includes("access"))) {
        console.warn(`Template "${template}" unavailable (${err.message}), falling back to "base" template...`);
        return sandboxFactory("base", options);
      }
      throw err;
    }
  }

  // Shell course: tasks create files, permissions and processes, so they get a
  // purpose-built isolated flow instead of "run one program".
  async function executeShellCourse(input) {
    const request = validateShellCourse(input);
    const started = Date.now();
    let sandbox;
    try {
      sandbox = await openSandbox(input, request.kind === "test" ? Math.max(sandboxTimeoutMs, shellLimits.testSandboxTimeoutMs) : Math.max(sandboxTimeoutMs, shellLimits.sessionSandboxTimeoutMs));
      if (request.kind === "test") {
        return await runShellTest(sandbox, request, { commandTimeoutMs: Math.max(commandTimeoutMs, shellLimits.testCommandTimeoutMs), truncate, started });
      }
      return await runShellSession(sandbox, request, { truncate, started });
    } finally {
      if (sandbox) await sandbox.kill().catch(() => {});
    }
  }

  return async function execute(input) {
    if (input?.language === "shellcourse") return executeShellCourse(input);
    const { entries, command } = validateSubmission(input);
    const isModuleBasedGo = input.language === "go" && entries.some(([name]) => name === "go.mod");
    const executionCommand = isModuleBasedGo && input.mode === "run" ? "go run ." : command;
    const started = Date.now();
    let sandbox;
    try {
      try {
        sandbox = await sandboxFactory(template, {
          apiKey,
          timeoutMs: sandboxTimeoutMs,
          allowInternetAccess: false,
          metadata: { app: "gauntlex", mode: input.mode, language: input.language },
        });
      } catch (err) {
        const msg = String(err?.message || "").toLowerCase();
        if (template !== "base" && (msg.includes("template") || msg.includes("not found") || msg.includes("does not exist") || msg.includes("access"))) {
          console.warn(`Template "${template}" unavailable (${err.message}), falling back to "base" template...`);
          sandbox = await sandboxFactory("base", {
            apiKey,
            timeoutMs: sandboxTimeoutMs,
            allowInternetAccess: false,
            metadata: { app: "gauntlex", mode: input.mode, language: input.language },
          });
        } else {
          throw err;
        }
      }
      await sandbox.files.write(entries.map(([name, data]) => ({ path: `/home/user/submission/${name}`, data })));
      if (input.language === "python" && input.mode === "run" && input.stdin) {
        await sandbox.files.write([{ path: "/tmp/gauntlex-stdin.data", data: input.stdin }]);
      }
      const pythonEnvs = input.language === "python" && input.mode === "test" ? await ensurePytest(sandbox) : {};

      try {
        const result = await sandbox.commands.run(executionCommand, {
          cwd: "/home/user/submission",
          timeoutMs: commandTimeoutMs,
          envs: {
            HOME: "/tmp",
            GOCACHE: "/tmp/go-cache",
            CARGO_TARGET_DIR: "/tmp/cargo-target",
            PYTEST_DISABLE_PLUGIN_AUTOLOAD: "1",
            PYTHONIOENCODING: "utf-8",
            ...pythonEnvs,
            ...(input.language === "go" && !isModuleBasedGo ? { GO111MODULE: "off" } : {}),
          },
        });
        return {
          passed: result.exitCode === 0,
          stdout: truncate(result.stdout),
          stderr: truncate(result.stderr),
          exitCode: result.exitCode,
          timedOut: false,
          durationMS: Date.now() - started,
        };
      } catch (error) {
        if (error instanceof CommandExitError) {
          return {
            passed: false,
            stdout: truncate(error.stdout),
            stderr: truncate(error.stderr || error.error),
            exitCode: error.exitCode,
            timedOut: false,
            durationMS: Date.now() - started,
          };
        }
        if (error instanceof TimeoutError || error?.name === "TimeoutError") {
          return {
            passed: false,
            stdout: "",
            stderr: "Execution exceeded the allowed time limit.",
            exitCode: -1,
            timedOut: true,
            durationMS: Date.now() - started,
          };
        }
        throw error;
      }
    } finally {
      if (sandbox) {
        await sandbox.kill().catch(() => {});
      }
    }
  };
}
