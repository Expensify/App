import {getDecodedTagName, getRuleTagRows, getTagNameError, isTagMissing, trimTag} from '@libs/TagUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import type {PolicyTagLists} from '@src/types/onyx';

import type {ValueOf} from 'type-fest';

import {translateLocal} from '../utils/TestHelper';

describe('TagUtils', () => {
    describe('getRuleTagRows', () => {
        beforeAll(() => {
            IntlStore.load(CONST.LOCALES.EN);
        });

        it('keeps saved levels with escaped colons and gaps accessible without workspace lists', () => {
            // Given a saved rule whose workspace no longer supplies any tag lists.
            const tag = 'Sales\\:West::Project';

            // When building its editable tag rows.
            const rows = getRuleTagRows([], tag, translateLocal);

            // Then only nonempty saved levels get rows, retaining their original navigation indexes.
            expect(rows).toEqual([
                {name: 'Tag', orderWeight: 0},
                {name: 'Tag', orderWeight: 2},
            ]);
        });

        it('merges saved levels with available lists without duplicates or empty disabled rows', () => {
            // Given partially available workspace lists and saved values missing from their options.
            const lists: Array<ValueOf<PolicyTagLists>> = [
                {name: 'Department', orderWeight: 0, required: false, tags: {Support: {name: 'Support', enabled: true}}},
                {name: 'Project', orderWeight: 2, required: false, tags: {}},
                {name: 'Unused', orderWeight: 3, required: false, tags: {Disabled: {name: 'Disabled', enabled: false}}},
            ];

            // When building rows before and after the missing list is loaded.
            const rows = getRuleTagRows(lists, 'Sales:Client:OldProject', translateLocal);
            const loadedRows = getRuleTagRows([...lists, {name: 'Client', orderWeight: 1, required: false, tags: {}}], 'Sales:Client:OldProject', translateLocal);

            // Then existing names survive, missing levels are visible, and hydration replaces the fallback.
            expect(rows).toEqual([
                {name: 'Department', orderWeight: 0},
                {name: 'Tag', orderWeight: 1},
                {name: 'Project', orderWeight: 2},
            ]);
            expect(loadedRows).toEqual([
                {name: 'Department', orderWeight: 0},
                {name: 'Client', orderWeight: 1},
                {name: 'Project', orderWeight: 2},
            ]);
        });

        it('does not invent tag rows for an empty rule without available choices', () => {
            // Given a new rule and no workspace lists.
            // When building its rows.
            // Then no empty fallback is shown.
            expect(getRuleTagRows([], '', translateLocal)).toEqual([]);
        });
    });

    describe('isTagMissing', () => {
        it('returns true if tag is undefined', () => {
            expect(isTagMissing(undefined)).toBe(true);
        });

        it('returns true if tag is an empty string', () => {
            expect(isTagMissing('')).toBe(true);
        });

        it('returns true if tag equals TAG_EMPTY_VALUE', () => {
            expect(isTagMissing(CONST.SEARCH.TAG_EMPTY_VALUE)).toBe(true);
        });

        it('returns false if tag is a valid string', () => {
            expect(isTagMissing('Project A')).toBe(false);
            expect(isTagMissing('Department')).toBe(false);
            expect(isTagMissing('Client Work')).toBe(false);
        });

        it('returns false for strings that look like but are not TAG_EMPTY_VALUE', () => {
            expect(isTagMissing('None')).toBe(false);
            expect(isTagMissing('NONE')).toBe(false);
            expect(isTagMissing(' none')).toBe(false);
            expect(isTagMissing('none ')).toBe(false);
        });

        it('returns false for tag with colons', () => {
            expect(isTagMissing('tag:with:colons')).toBe(false);
        });
    });

    describe('trimTag', () => {
        it('removes a single trailing colon', () => {
            expect(trimTag('tag:')).toBe('tag');
        });

        it('removes multiple trailing colons', () => {
            expect(trimTag('tag:::')).toBe('tag');
        });

        it('does not change string without trailing colon', () => {
            expect(trimTag('tag')).toBe('tag');
        });

        it('does not remove internal colons', () => {
            expect(trimTag('a:b:c')).toBe('a:b:c');
        });

        it('removes only the trailing colons while keeping internal ones', () => {
            expect(trimTag('a:b:')).toBe('a:b');
        });

        it('returns empty string when input is empty', () => {
            expect(trimTag('')).toBe('');
        });

        it('returns empty string when input is only colons', () => {
            expect(trimTag('::::')).toBe('');
        });

        it('handles escaped colons correctly', () => {
            expect(trimTag('tag\\:name:')).toBe('tag\\:name');
            expect(trimTag('tag\\:name\\:')).toBe('tag\\:name\\:');
            expect(trimTag('tag\\:name\\\\::')).toBe('tag\\:name\\\\:');
        });
    });

    describe('getDecodedTagName', () => {
        it('decodes &amp; to &', () => {
            expect(getDecodedTagName('R&amp;D')).toBe('R&D');
        });

        it('returns an unencoded string unchanged', () => {
            expect(getDecodedTagName('R&D')).toBe('R&D');
        });

        it('returns an empty string when input is empty', () => {
            expect(getDecodedTagName('')).toBe('');
        });

        it('decodes other common HTML entities', () => {
            expect(getDecodedTagName('a &lt; b &gt; c')).toBe('a < b > c');
            expect(getDecodedTagName('&quot;hello&quot;')).toBe('"hello"');
        });
    });

    describe('getTagNameError', () => {
        const encodedResearchAndDevelopment = 'R&amp;D';
        const tags = {
            Engineering: {name: 'Engineering', enabled: true},
            [encodedResearchAndDevelopment]: {name: encodedResearchAndDevelopment, enabled: true},
        };

        it('does not flag an HTML-encoded tag as a duplicate of its decoded name', () => {
            expect(getTagNameError(tags, 'R&D', 'R&D')).toBeUndefined();
        });

        it('flags a decoded name that already exists as an encoded tag', () => {
            expect(getTagNameError(tags, 'R&D')).toBe(CONST.INPUT_VALIDATION_ERRORS.EXISTING);
            expect(getTagNameError(tags, 'R&D', 'Engineering')).toBe(CONST.INPUT_VALIDATION_ERRORS.EXISTING);
        });

        it('returns tooLong when a colon pushes the escaped stored name over the limit', () => {
            // Given a 255-character name with one colon. Persistence turns `:` into `\:`, so the stored name is 256 characters.
            const nameWithColon = `${'a'.repeat(CONST.API_TRANSACTION_TAG_MAX_LENGTH - 1)}:`;

            // When we validate the name for create, edit, or inline
            const error = getTagNameError(undefined, nameWithColon);

            // Then it is too long because expense submit rejects stored tags over the API max
            expect(error).toBe(CONST.INPUT_VALIDATION_ERRORS.TOO_LONG);
        });

        it('accepts a name at the limit when escaping does not add characters', () => {
            // Given a 255-character name with no colons, so the stored name stays 255 characters
            const name = 'a'.repeat(CONST.API_TRANSACTION_TAG_MAX_LENGTH);

            // When we validate it
            const error = getTagNameError(undefined, name);

            // Then it is accepted
            expect(error).toBeUndefined();
        });

        it('flags an HTML-like name the Name page already rejects', () => {
            // Given a tag the admin is renaming from the table
            // When the new name is an HTML-like token such as </>
            // Then the name is invalid, because the Name page blocks it and the table must not save it
            expect(getTagNameError(tags, '</>', 'Engineering')).toBe(CONST.INPUT_VALIDATION_ERRORS.INVALID);
        });

        it('flags a non-standard angle-bracket name the Name page rejects', () => {
            // Given a tag the admin is renaming from the table
            // When the new name is a non-standard angle-bracket token such as <✓>
            // Then the name is invalid, because tag name pages use strict HTML checks and the table must not save it
            expect(getTagNameError(tags, '<\u2713>', 'Engineering')).toBe(CONST.INPUT_VALIDATION_ERRORS.INVALID);
        });

        it('allows a whitelisted angle-bracket token', () => {
            // Given a tag the admin is renaming
            // When the new name is a harmless token the Name page already allows, such as <>
            // Then the name is valid, so the table and the Name page stay in agreement
            expect(getTagNameError(tags, '<>', 'Engineering')).toBeUndefined();
        });

        it('accepts a name with a colon when the escaped length is still within the limit', () => {
            // Given 254 characters including one colon, which stores as 255 characters
            const nameWithColon = `${'a'.repeat(CONST.API_TRANSACTION_TAG_MAX_LENGTH - 2)}:`;

            // When we validate it
            const error = getTagNameError(undefined, nameWithColon);

            // Then it is accepted because the persisted name is not over the API max
            expect(error).toBeUndefined();
        });
    });
});
