import type CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

import type {RuleFilterNode} from './RuleFilters';

/**
 * A transaction lifecycle event that can fire a field requirement rule. A rule fires on both, so that editing an
 * existing expense into a matching category applies the requirement too.
 */
type RequireFieldTrigger = typeof CONST.RULES.TRIGGERS.CREATE_TRANSACTION | typeof CONST.RULES.TRIGGERS.UPDATE_TRANSACTION;

/**
 * The triggers of a rule, keyed by a string index starting at 1 (e.g. `{"1": "CreateTransaction"}`). A rule fires when
 * any of its triggers matches the transaction event.
 */
type RequireFieldTriggers = Record<string, RequireFieldTrigger>;

/**
 * The name of the action a rule performs when it matches (currently only `RequireField`).
 */
type RequireFieldActionName = typeof CONST.RULES.ACTIONS.REQUIRE_FIELD;

/**
 * The expense field a `RequireField` action makes mandatory.
 */
type RequireFieldActionField = ValueOf<typeof CONST.RULES.REQUIRE_FIELD.FIELD>;

/**
 * A single requirement applied to expenses that match the rule's filters. Each requirement is its own rule with a
 * single action, so `receipt` and `comment` on the same category are two rules rather than one with two actions.
 */
type RequireFieldAction = {
    /** What the rule does when it matches. */
    name: RequireFieldActionName;

    /** The expense field the action makes mandatory. */
    field: RequireFieldActionField;

    /**
     * Whether the field is required or waived. `false` waives a requirement the workspace applies elsewhere, so a
     * category can opt out of it.
     *
     * Rules written before the engine carried this are missing it, which reads the same as `true`.
     */
    value?: boolean;
};

/**
 * The actions of a rule, keyed by a string index starting at 1 (e.g. `{"1": {"name": "RequireField", "field": "receipt"}}`).
 */
type RequireFieldActions = Record<string, RequireFieldAction>;

/**
 * The body of a single field requirement rule. When a transaction event matches one of the `triggers` and the
 * `filters` match the transaction, the expense has to carry the field the rule names.
 *
 * `comment` and `attendees` apply to every expense in the category, so their filters hold the category alone.
 * `receipt` and `itemizedReceipt` only apply from a threshold upwards, so their filters combine the category with
 * an amount comparison.
 */
type RequireFieldRule = {
    /** Transaction lifecycle events that fire this rule. */
    triggers: RequireFieldTriggers;

    /** Conditions that must match the transaction for the rule to fire. */
    filters: RuleFilterNode;

    /** The field the matching expense has to carry. */
    actions: RequireFieldActions;
};

export type {RequireFieldAction, RequireFieldActionField, RequireFieldRule};
