import { readFile, readdir } from "node:fs/promises";
import { extname, join, relative } from "node:path";
import process from "node:process";

const root = process.cwd();
const customerFacingRoots = [
  join(root, "apps", "web", "app"),
  join(root, "apps", "web", "components"),
];
const secretScanRoots = [
  join(root, "apps"),
  join(root, "infra"),
  join(root, "docs"),
];
const sourceExtensions = new Set([
  ".css",
  ".env",
  ".html",
  ".js",
  ".json",
  ".jsx",
  ".md",
  ".mjs",
  ".prisma",
  ".sql",
  ".ts",
  ".tsx",
  ".yaml",
  ".yml",
]);
const ignoredDirectories = new Set([
  ".next",
  "coverage",
  "dist",
  "node_modules",
]);

const forbiddenCustomerCopy = [
  { label: "lien ou route de démonstration", pattern: /\/demo\b/giu },
  { label: "promesse de démonstration", pattern: /explorer la démo/giu },
  { label: "ancien mode Sérénité", pattern: /\bsérénité\b/giu },
  {
    label: "ancien mode Command",
    pattern:
      /\bcommand center\b|data-experience\s*=\s*["']command["']|manager-command|experience-card--command|command-preview/giu,
  },
  { label: "détail de cookie", pattern: /\bhttponly\b/giu },
  { label: "détail CSRF", pattern: /\bcsrf\b/giu },
  { label: "nom du fournisseur IA", pattern: /\bgemini\b/giu },
  { label: "mention de données fictives", pattern: /données fictives/giu },
];

const exposedSecretPatterns = [
  {
    label: "clé Gemini/Google",
    pattern: /\b(?:AIza|AQ\.)[A-Za-z0-9_-]{20,}\b/gu,
  },
  {
    label: "secret renseigné dans un fichier",
    pattern:
      /\b(?:GEMINI_API_KEY|JWT_ACCESS_SECRET|JWT_REFRESH_SECRET|MINIO_SECRET_KEY)\s*=\s*(?!\$\{|<|change|replace|your|$)[^\s#]{12,}/giu,
  },
];

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (entry.isDirectory() && ignoredDirectories.has(entry.name)) {
      continue;
    }

    const absolutePath = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(absolutePath)));
      continue;
    }

    if (sourceExtensions.has(extname(entry.name).toLowerCase())) {
      files.push(absolutePath);
    }
  }

  return files;
}

async function scan(files, rules) {
  const findings = [];

  for (const file of files) {
    const content = await readFile(file, "utf8");
    for (const rule of rules) {
      rule.pattern.lastIndex = 0;
      for (const match of content.matchAll(rule.pattern)) {
        const line = content.slice(0, match.index).split(/\r?\n/u).length;
        findings.push({
          file: relative(root, file),
          label: rule.label,
          line,
          value: match[0],
        });
      }
    }
  }

  return findings;
}

const customerFiles = (
  await Promise.all(customerFacingRoots.map((directory) => walk(directory)))
).flat();
const secretFiles = (
  await Promise.all(secretScanRoots.map((directory) => walk(directory)))
).flat();

const findings = [
  ...(await scan(customerFiles, forbiddenCustomerCopy)),
  ...(await scan(secretFiles, exposedSecretPatterns)),
];

if (findings.length > 0) {
  console.error("Contrôle de présentation produit échoué :");
  for (const finding of findings) {
    console.error(
      `- ${finding.file}:${finding.line} — ${finding.label} (${JSON.stringify(
        finding.value,
      )})`,
    );
  }
  process.exitCode = 1;
} else {
  console.log(
    "Présentation produit validée : aucun texte interne ni secret détecté.",
  );
}
