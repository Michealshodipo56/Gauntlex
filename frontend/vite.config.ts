import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

const root = path.dirname(fileURLToPath(import.meta.url))
const subjectsRoot = path.resolve(root, "../01/subjects")

function walk(directory: string): string[] {
  if (!fs.existsSync(directory)) return []
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const target = path.join(directory, entry.name)
    return entry.isDirectory() ? walk(target) : [target]
  })
}

function plainText(markdown: string) {
  return markdown
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/^#+\s*/gm, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_`>|]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

function taskDescription(markdown: string) {
  const instructions = markdown.match(/^#{2,4}\s+Instructions\s*$([\s\S]*?)(?=^#{1,4}\s+|\s*$)/mi)?.[1]
  const source = instructions || markdown
  const paragraphs = plainText(source).split(/\n\s*\n/).filter(part => part.length > 30 && !part.startsWith("http"))
  return (paragraphs[0] || "Complete this task and demonstrate your understanding during the audit.").slice(0, 220)
}

function classify(file: string, content: string) {
  const normalized = file.replaceAll(path.sep, "/")
  const lower = `${normalized}\n${content}`.toLowerCase()
  if (/\/(0-shell|cl|cl-camp\d+|explain|to-git-or-not-to-git|who-are-you|now-get-to-work)(\/|$)/.test(normalized)) return ["Shell & CLI", "shell"]
  if (normalized.includes("/blockchain/")) return ["Blockchain", lower.includes("package main") ? "go" : lower.includes("javascript") || lower.includes("node.js") ? "javascript" : "solidity"]
  if (normalized.includes("/cybersecurity/")) return ["Cybersecurity", "python"]
  if (normalized.includes("/devops/") || normalized.includes("/sys/")) return ["AdminSys & DevOps", "shell"]
  if (normalized.includes("/ai/") || normalized.includes("/AI.GO/")) return ["Artificial Intelligence", lower.includes("package main") ? "go" : "python"]
  if (normalized.includes("/mobile-dev/")) return ["Mobile Development", "dart"]
  if (normalized.includes("/gaming/")) return ["Game Development", "cpp"]
  if (normalized.includes("/java/")) return ["Java", "java"]
  if (/\b(c\+\+|g\+\+|std::|#include <iostream>)\b/.test(lower)) return ["Core Projects", "cpp"]
  if (/\b(python|python3|pip |def __init__)\b/.test(lower)) return ["Core Projects", "python"]
  if (/\b(php|laravel|composer\.json)\b/.test(lower)) return ["Core Projects", "php"]
  if (/\b(ruby|rails|gemfile)\b/.test(lower)) return ["Core Projects", "ruby"]
  if (/\b(gcc|#include <unistd\.h>|#include <stdio\.h>)\b/.test(lower)) return ["Core Projects", "c"]
  if (/\b(cargo|rust|fn main|impl |struct )\b/.test(lower)) return ["Rust Piscine", "rust"]
  if (/\b(javascript|const |let |document\.|export |=>)\b/.test(lower)) return [normalized.includes("-dom") ? "DOM" : "JavaScript Piscine", normalized.includes("-dom") ? "web" : "javascript"]
  if (/\b(shell|bash|chmod|grep|awk|sed|\.sh)\b/.test(lower)) return ["Shell & CLI", "shell"]
  if (/\b(package main|golang|go mod|func )\b/.test(lower)) return ["Go Piscine", "go"]
  return ["Core Projects", "general"]
}

function curriculumManifest(): Plugin {
  const virtualId = "virtual:curriculum-manifest"
  const resolvedId = `\0${virtualId}`
  return {
    name: "gauntlex-curriculum-manifest",
    resolveId(id) { return id === virtualId ? resolvedId : undefined },
    load(id) {
      if (id !== resolvedId) return undefined
      if (!fs.existsSync(subjectsRoot)) {
        return `export default []`
      }
      const files = walk(subjectsRoot)
      const tests = files.filter(file => /(?:_test\.(?:js|sh)|\.json)$/.test(file)).map(file => path.basename(file))
      const subjects = files.filter(file =>
        file.endsWith("README.md") &&
        !file.includes(`${path.sep}audit${path.sep}`) &&
        path.dirname(file) !== subjectsRoot
      ).map(file => {
        const content = fs.readFileSync(file, "utf8")
        const relative = path.relative(subjectsRoot, path.dirname(file)).replaceAll(path.sep, "/")
        const parts = relative.split("/")
        const name = parts.at(-1) || relative
        const slug = parts.join("--")
        const heading = content.match(/^#{1,3}\s+(.+)$/m)?.[1]?.replace(/[`*_]/g, "").trim()
        const [track, language] = classify(file, content)
        const auditFile = path.join(path.dirname(file), "audit", "README.md")
        const normalized = name.replace(/-dom$/, "")
        return {
          slug,
          title: heading || name.replace(/[-_]/g, " ").replace(/\b\w/g, char => char.toUpperCase()),
          description: taskDescription(content),
          language,
          track,
          group: parts.length > 1 ? parts.slice(0, -1).join(" / ") : track,
          hasAudit: fs.existsSync(auditFile),
          hasAutomatedTests: tests.some(test => test.startsWith(`${name}_test.`) || test.startsWith(`${normalized}-dom_test.`) || test === `${name}.json`),
          sourcePath: `01/subjects/${relative}/README.md`,
        }
      })
      return `export default ${JSON.stringify(subjects)}`
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  process.env.VITE_SITE_URL = env.VITE_SITE_URL || process.env.VITE_SITE_URL || 'http://localhost:5173'
  return {
    plugins: [curriculumManifest(), react(), tailwindcss()],
  }
})
