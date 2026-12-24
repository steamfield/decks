import { join } from "node:path";
import { expect, it, onTestFinished } from "vitest";
import { fixture } from "../dev/server.test-support";
import { loadPatterns } from "./prose-patterns";

it.each([
  ["no rule", "", "has no error-severity patterns"],
  ["only warnings", "x\twarn\tfoo\tbar\n", "has no error-severity patterns"],
  ["a misspelled severity", "x\terorr\tfoo\tbar\n", 'pattern "x" has severity "erorr"'],
  ["a pattern without a regex", "x\terror\t\tbar\n", 'pattern "x" has no regex'],
  ["a regex that does not parse", "x\terror\t[\tbar\n", "Invalid regular expression"],
])("refuses a rules file with %s", async (_, rules, message) => {
  const { dir } = await fixture(onTestFinished, { "rules.tsv": rules });
  expect(() => loadPatterns(join(dir, "rules.tsv"))).toThrow(message);
});
