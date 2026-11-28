import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { compileFromFile } from "json-schema-to-typescript";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const repositoryRoot = path.resolve(packageRoot, "../..");
const outputDirectory = path.join(packageRoot, "src/generated");

const contracts = [
  ["playbook.schema.json", "playbook.ts"],
  ["person.schema.json", "person.ts"],
  ["sales-list.schema.json", "sales-list.ts"],
  ["lead-snapshot.schema.json", "lead-snapshot.ts"],
  ["call-event.schema.json", "call-event.ts"],
  ["learning-record.schema.json", "learning-record.ts"]
];

await mkdir(outputDirectory, { recursive: true });

for (const [schemaName, outputName] of contracts) {
  const source = await compileFromFile(path.join(repositoryRoot, "schemas", schemaName), {
    bannerComment: "/* Generated from schemas/. Do not edit directly. */",
    cwd: path.join(repositoryRoot, "schemas"),
    unreachableDefinitions: true,
    style: {
      bracketSpacing: true,
      printWidth: 100,
      semi: true,
      singleQuote: false,
      tabWidth: 2,
      trailingComma: "none",
      useTabs: false
    }
  });

  await writeFile(path.join(outputDirectory, outputName), source, "utf8");
}
