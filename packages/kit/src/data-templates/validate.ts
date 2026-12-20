/**
 * The prop checks every data template shares. Each throws an `Error` reading
 * `<template> <prop> must <rule>, got <value>`, which the slide's error state shows, so an
 * author can fix the value it names. Slides are MDX, which no type checker reads, so each check
 * takes `unknown` and names a value of the wrong type the same way as one out of range.
 */
import { TEMPLATE_BUILDS, type TemplateBuild } from "@react-decks/core";
import { theme } from "../theme/theme";
import type { Hue } from "../theme/theme-resolve";

function shown(value: unknown): string {
  return typeof value === "number" ? String(value) : JSON.stringify(value);
}

/**
 * Throws the shared error for a prop that breaks a rule. Templates call it directly for rules
 * only they have (a sorted list, a running total).
 *
 * @param rule - What the prop must be, read after "must": "be sorted largest first".
 * @throws {Error} Always.
 */
export function invalid(template: string, prop: string, rule: string, value: unknown): never {
  throw new Error(`${template} ${prop} must ${rule}, got ${shown(value)}`);
}

/**
 * Checks `at` is a click number.
 *
 * @throws {Error} When `at` is negative or not an integer.
 */
export function requireClick(template: string, at: unknown): void {
  if (typeof at !== "number" || !Number.isInteger(at) || at < 0)
    invalid(template, "at", "be a nonnegative integer", at);
}

/**
 * Checks a label or line has text and fits.
 *
 * @param max - The most characters the slide has room for.
 * @throws {Error} When the text is blank or longer than `max`.
 */
export function requireText(
  template: string,
  prop: string,
  value: unknown,
  max: number,
): asserts value is string {
  if (typeof value !== "string" || !value.trim()) invalid(template, prop, "contain text", value);
  if (value.length > max) invalid(template, prop, `be at most ${max} characters`, value);
}

/** The most characters a value's prefix or suffix may have. */
const AFFIX_LIMIT = 8;

/**
 * Checks a value prefix or suffix fits; an empty one is allowed.
 *
 * @throws {Error} When it is longer than 8 characters.
 */
export function requireAffix(template: string, prop: "prefix" | "suffix", value: unknown): void {
  if (typeof value !== "string" || value.length > AFFIX_LIMIT)
    invalid(template, prop, `be at most ${AFFIX_LIMIT} characters`, value);
}

/**
 * Checks a list has a drawable number of entries.
 *
 * @throws {Error} When it has fewer than `min` or more than `max`.
 */
export function requireCount(
  template: string,
  prop: string,
  list: unknown,
  min: number,
  max: number,
): void {
  const rule = `have ${min} to ${max} entries`;
  if (!Array.isArray(list)) invalid(template, prop, rule, list);
  if (list.length < min || list.length > max)
    throw new Error(
      `${template} ${prop} must ${rule}, got ${list.length} ${list.length === 1 ? "entry" : "entries"}`,
    );
}

/**
 * Checks a value can sit on an axis that starts at `min`.
 *
 * @throws {Error} When it is not finite or is below `min`.
 */
export function requireAmount(template: string, prop: string, value: unknown, min = 0): void {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min)
    invalid(template, prop, `be a finite number of at least ${min}`, value);
}

/**
 * Checks a focus prop points at an entry of its list.
 *
 * @param length - The length of the list the index points into.
 * @throws {Error} When it is not an integer from 0 to `length - 1`.
 */
export function requireIndex(template: string, prop: string, value: unknown, length: number): void {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value >= length)
    invalid(template, prop, `be an integer from 0 to ${length - 1}`, value);
}

/**
 * Checks `accent` names one of the theme's hues.
 *
 * @throws {Error} When the theme has no ramp of that name.
 */
export function requireAccent(template: string, accent: unknown): asserts accent is Hue {
  const hues = Object.keys(theme().ramps);
  if (typeof accent !== "string" || !hues.includes(accent))
    invalid(template, "accent", `be one of ${hues.join(", ")}`, accent);
}

/**
 * Checks `build` names one of the build modes.
 *
 * @throws {Error} When it is not "steps", "focus" or "together".
 */
export function requireBuild(template: string, build: unknown): asserts build is TemplateBuild {
  if (!TEMPLATE_BUILDS.some((mode) => mode === build))
    invalid(template, "build", `be one of ${TEMPLATE_BUILDS.join(", ")}`, build);
}
