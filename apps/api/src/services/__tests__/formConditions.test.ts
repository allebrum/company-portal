import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CONDITION_OPERATOR_LABELS,
  FORM_CONDITION_OPERATORS,
  conditionOperatorNeedsValue,
  evaluateCondition,
  evaluateConditions,
  fieldIsRequired,
  fieldIsVisible,
  parseConditionNumber,
  type FormField,
  type FormFieldCondition,
} from '@allebrum/shared';

function cond(
  fieldId: string,
  operator: FormFieldCondition['operator'],
  value?: FormFieldCondition['value'],
): FormFieldCondition {
  return value === undefined ? { fieldId, operator } : { fieldId, operator, value };
}

test('numeric operators compare both sides as numbers', () => {
  const answers = { guests: 3 };
  assert.equal(evaluateCondition(cond('guests', 'gt', 1), answers), true);
  assert.equal(evaluateCondition(cond('guests', 'gt', 3), answers), false);
  assert.equal(evaluateCondition(cond('guests', 'gte', 3), answers), true);
  assert.equal(evaluateCondition(cond('guests', 'gte', 4), answers), false);
  assert.equal(evaluateCondition(cond('guests', 'lt', 4), answers), true);
  assert.equal(evaluateCondition(cond('guests', 'lt', 3), answers), false);
  assert.equal(evaluateCondition(cond('guests', 'lte', 3), answers), true);
  assert.equal(evaluateCondition(cond('guests', 'lte', 2), answers), false);
});

test('numeric operators accept string answers and values, including zero', () => {
  assert.equal(evaluateCondition(cond('guests', 'gt', '1'), { guests: '2' }), true);
  assert.equal(evaluateCondition(cond('guests', 'gt', 1), { guests: ' 2 ' }), true);
  assert.equal(evaluateCondition(cond('n', 'gte', 0), { n: 0 }), true);
  assert.equal(evaluateCondition(cond('n', 'gt', -1), { n: '0' }), true);
  assert.equal(evaluateCondition(cond('n', 'lt', 0.5), { n: 0.25 }), true);
});

test('numeric operators fail on empty or non-numeric answers', () => {
  assert.equal(evaluateCondition(cond('guests', 'gt', 1), { guests: '' }), false);
  assert.equal(evaluateCondition(cond('guests', 'gt', 1), { guests: '   ' }), false);
  assert.equal(evaluateCondition(cond('guests', 'gt', 1), {}), false);
  assert.equal(evaluateCondition(cond('guests', 'gte', 1), { guests: null }), false);
  assert.equal(evaluateCondition(cond('guests', 'lt', 1), { guests: 'two' }), false);
  assert.equal(evaluateCondition(cond('guests', 'lte', 1), { guests: true }), false);
  assert.equal(evaluateCondition(cond('guests', 'gt', 1), { guests: [2] }), false);
  assert.equal(evaluateCondition(cond('guests', 'gt', 'nope'), { guests: 5 }), false);
});

test('parseConditionNumber rejects booleans, arrays, and non-finite values', () => {
  assert.equal(parseConditionNumber(4), 4);
  assert.equal(parseConditionNumber('4.5'), 4.5);
  assert.equal(parseConditionNumber(' 8 '), 8);
  assert.equal(parseConditionNumber(''), null);
  assert.equal(parseConditionNumber(true), null);
  assert.equal(parseConditionNumber([1]), null);
  assert.equal(parseConditionNumber(Number.NaN), null);
  assert.equal(parseConditionNumber(Number.POSITIVE_INFINITY), null);
});

test('existing operators stay backward compatible', () => {
  assert.equal(evaluateCondition(cond('plan', 'equals', 'pro'), { plan: 'pro' }), true);
  assert.equal(evaluateCondition(cond('plan', 'equals', 1), { plan: '1' }), true);
  assert.equal(evaluateCondition(cond('plan', 'not_equals', 'pro'), { plan: 'free' }), true);
  assert.equal(evaluateCondition(cond('plan', 'includes', 'pr'), { plan: 'pro' }), true);
  assert.equal(evaluateCondition(cond('tags', 'includes', 'b'), { tags: ['a', 'b'] }), true);
  assert.equal(evaluateCondition(cond('email', 'is_truthy'), { email: 'a@b.com' }), true);
  assert.equal(evaluateCondition(cond('email', 'is_truthy'), { email: '  ' }), false);
  assert.equal(evaluateCondition(cond('email', 'is_falsy'), { email: '' }), true);
  assert.equal(evaluateCondition(cond('ok', 'is_falsy'), { ok: [] }), true);
});

test('evaluateConditions requires every condition to pass and fails on an empty list', () => {
  const answers = { guests: 3, name: 'Ada' };
  assert.equal(evaluateConditions(undefined, answers), false);
  assert.equal(evaluateConditions([], answers), false);
  assert.equal(
    evaluateConditions([cond('guests', 'gt', 1), cond('name', 'is_truthy')], answers),
    true,
  );
  assert.equal(
    evaluateConditions([cond('guests', 'gt', 1), cond('name', 'is_falsy')], answers),
    false,
  );
});

test('RSVP: guest names show and are required only when guest count is greater than 1', () => {
  const names: FormField = {
    id: 'guest_names',
    label: 'Guest names',
    type: 'textarea',
    required: false,
    placeholder: '',
    helpText: '',
    autocomplete: '',
    options: [],
    validation: {},
    showWhen: [cond('guest_count', 'gt', 1)],
    requiredWhen: [cond('guest_count', 'gt', 1)],
  };

  assert.equal(fieldIsVisible(names, { guest_count: 1 }), false);
  assert.equal(fieldIsRequired(names, { guest_count: 1 }), false);
  assert.equal(fieldIsVisible(names, { guest_count: 2 }), true);
  assert.equal(fieldIsRequired(names, { guest_count: 2 }), true);
  assert.equal(fieldIsVisible(names, { guest_count: '3' }), true);
  assert.equal(fieldIsVisible(names, { guest_count: '' }), false);
});

test('a field with no show-if is visible; required-if does not override a missing answer when conditions fail', () => {
  const always: FormField = {
    id: 'email',
    label: 'Email',
    type: 'email',
    required: true,
    placeholder: '',
    helpText: '',
    autocomplete: '',
    options: [],
    validation: {},
    showWhen: [],
    requiredWhen: [],
  };
  assert.equal(fieldIsVisible(always, {}), true);
  assert.equal(fieldIsRequired(always, {}), true);
});

test('operator labels and value requirements cover the full enum', () => {
  for (const op of FORM_CONDITION_OPERATORS) {
    assert.ok(CONDITION_OPERATOR_LABELS[op], `missing label for ${op}`);
  }
  assert.equal(conditionOperatorNeedsValue('equals'), true);
  assert.equal(conditionOperatorNeedsValue('gt'), true);
  assert.equal(conditionOperatorNeedsValue('gte'), true);
  assert.equal(conditionOperatorNeedsValue('lt'), true);
  assert.equal(conditionOperatorNeedsValue('lte'), true);
  assert.equal(conditionOperatorNeedsValue('is_truthy'), false);
  assert.equal(conditionOperatorNeedsValue('is_falsy'), false);
});
