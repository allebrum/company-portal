import type { FormConditionOperator, FormField, FormFieldCondition } from './schemas/forms';

/** Friendly labels for the builder. Stored operator values stay unchanged. */
export const CONDITION_OPERATOR_LABELS: Record<FormConditionOperator, string> = {
  equals: 'equals',
  not_equals: 'does not equal',
  includes: 'includes',
  is_truthy: 'is filled in',
  is_falsy: 'is empty',
  gt: 'is greater than',
  gte: 'is at least',
  lt: 'is less than',
  lte: 'is at most',
};

const OPERATORS_NEED_VALUE = new Set<FormConditionOperator>([
  'equals',
  'not_equals',
  'includes',
  'gt',
  'gte',
  'lt',
  'lte',
]);

export function conditionOperatorNeedsValue(operator: FormConditionOperator): boolean {
  return OPERATORS_NEED_VALUE.has(operator);
}

export function asComparableValue(value: unknown): string {
  if (Array.isArray(value)) return value.map((v) => String(v)).join('|');
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') return String(value);
  if (value == null) return '';
  return String(value).trim();
}

/**
 * Parse a condition operand as a finite number.
 * Empty, boolean, array, or non-numeric values return null (the condition fails).
 */
export function parseConditionNumber(value: unknown): number | null {
  if (value == null || value === '') return null;
  if (typeof value === 'boolean' || Array.isArray(value)) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const n = Number(String(value).trim());
  return Number.isFinite(n) ? n : null;
}

export function evaluateCondition(condition: FormFieldCondition, answers: Record<string, unknown>): boolean {
  const left = answers[condition.fieldId];
  const right = condition.value;

  switch (condition.operator) {
    case 'is_truthy':
      if (Array.isArray(left)) return left.length > 0;
      if (typeof left === 'string') return left.trim().length > 0;
      return !!left;
    case 'is_falsy':
      if (Array.isArray(left)) return left.length === 0;
      if (typeof left === 'string') return left.trim().length === 0;
      return !left;
    case 'includes': {
      if (Array.isArray(left)) return left.map((v) => String(v)).includes(String(right ?? ''));
      return asComparableValue(left).includes(String(right ?? ''));
    }
    case 'not_equals':
      return asComparableValue(left) !== asComparableValue(right);
    case 'gt':
    case 'gte':
    case 'lt':
    case 'lte': {
      const l = parseConditionNumber(left);
      const r = parseConditionNumber(right);
      if (l == null || r == null) return false;
      if (condition.operator === 'gt') return l > r;
      if (condition.operator === 'gte') return l >= r;
      if (condition.operator === 'lt') return l < r;
      return l <= r;
    }
    case 'equals':
    default:
      return asComparableValue(left) === asComparableValue(right);
  }
}

export function evaluateConditions(
  conditions: FormFieldCondition[] | undefined,
  answers: Record<string, unknown>,
): boolean {
  if (!conditions || conditions.length === 0) return false;
  return conditions.every((c) => evaluateCondition(c, answers));
}

export function fieldIsVisible(field: Pick<FormField, 'showWhen'>, answers: Record<string, unknown>): boolean {
  if (!field.showWhen || field.showWhen.length === 0) return true;
  return evaluateConditions(field.showWhen, answers);
}

export function fieldIsRequired(
  field: Pick<FormField, 'required' | 'requiredWhen'>,
  answers: Record<string, unknown>,
): boolean {
  return !!field.required || evaluateConditions(field.requiredWhen, answers);
}
