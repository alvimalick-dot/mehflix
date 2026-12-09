export type VendorFieldType = "text" | "number" | "boolean" | "select" | "multiselect";

export interface VendorFieldDefinition {
  key: string;
  label: string;
  dataType: VendorFieldType;
  isRequired: boolean;
  options: unknown;
  validation: unknown;
}

export type NormalizedVendorFields = Record<string, string | number | boolean | string[]>;

export type VendorFieldValidation =
  | { success: true; fields: NormalizedVendorFields }
  | { success: false; errors: string[] };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function optionsList(value: unknown): unknown[] {
  if (Array.isArray(value)) {
    return value;
  }
  if (isRecord(value) && Array.isArray(value.values)) {
    return value.values;
  }
  return [];
}

function optionValue(option: unknown): unknown {
  return isRecord(option) && "value" in option ? option.value : option;
}

function limits(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {};
}

function finiteNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

export function validateVendorFields(
  definitions: readonly VendorFieldDefinition[],
  input: unknown,
): VendorFieldValidation {
  if (!isRecord(input)) {
    return { success: false, errors: ["Fields must be an object."] };
  }

  const definitionByKey = new Map(definitions.map((definition) => [definition.key, definition]));
  const errors: string[] = [];

  for (const key of Object.keys(input)) {
    if (!definitionByKey.has(key)) {
      errors.push(`Unknown category field: ${key}.`);
    }
  }

  const normalized: NormalizedVendorFields = {};
  for (const definition of definitions) {
    const value = input[definition.key];
    if (value === undefined) {
      if (definition.isRequired) {
        errors.push(`${definition.label} is required.`);
      }
      continue;
    }

    const rules = limits(definition.validation);
    const allowed = optionsList(definition.options).map(optionValue);
    switch (definition.dataType) {
      case "text": {
        if (typeof value !== "string") {
          errors.push(`${definition.label} must be text.`);
          break;
        }
        const text = value.trim();
        const maxLength = finiteNumber(rules.maxLength);
        const minLength = finiteNumber(rules.minLength);
        if (maxLength !== undefined && text.length > maxLength) {
          errors.push(`${definition.label} is too long.`);
        } else if (minLength !== undefined && text.length < minLength) {
          errors.push(`${definition.label} is too short.`);
        } else {
          normalized[definition.key] = text;
        }
        break;
      }
      case "number": {
        if (typeof value !== "number" || !Number.isFinite(value)) {
          errors.push(`${definition.label} must be a finite number.`);
          break;
        }
        const min = finiteNumber(rules.min);
        const max = finiteNumber(rules.max);
        if ((min !== undefined && value < min) || (max !== undefined && value > max)) {
          errors.push(`${definition.label} is outside the allowed range.`);
        } else {
          normalized[definition.key] = value;
        }
        break;
      }
      case "boolean":
        if (typeof value !== "boolean") {
          errors.push(`${definition.label} must be true or false.`);
        } else {
          normalized[definition.key] = value;
        }
        break;
      case "select":
        if (typeof value !== "string" || !allowed.includes(value)) {
          errors.push(`${definition.label} must be one of the configured options.`);
        } else {
          normalized[definition.key] = value;
        }
        break;
      case "multiselect":
        if (
          !Array.isArray(value) ||
          value.some((item) => typeof item !== "string" || !allowed.includes(item))
        ) {
          errors.push(`${definition.label} contains an invalid option.`);
        } else {
          normalized[definition.key] = [...new Set(value)];
        }
        break;
    }
  }

  return errors.length > 0
    ? { success: false, errors }
    : { success: true, fields: normalized };
}
