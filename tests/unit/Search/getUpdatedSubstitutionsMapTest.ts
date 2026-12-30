/* eslint-disable @typescript-eslint/naming-convention */
// we need "dirty" object key names in these tests
import {getQueryWithSubstitutions} from '@components/Search/SearchRouter/getQueryWithSubstitutions';

import {getUpdatedSubstitutionsMap} from '@src/components/Search/SearchRouter/getUpdatedSubstitutionsMap';

describe('getUpdatedSubstitutionsMap should return updated and cleaned substitutions map', () => {
    test('when there were no substitutions', () => {
        const userTypedQuery = 'foo bar';
        const substitutionsMock = {};

        const result = getUpdatedSubstitutionsMap(userTypedQuery, substitutionsMock);

        expect(result).toStrictEqual({});
    });

    test('when query has a substitution and it did not change', () => {
        const userTypedQuery = 'foo from:Mat';
        const substitutionsMock = {
            'from:Mat': '@mateusz',
        };

        const result = getUpdatedSubstitutionsMap(userTypedQuery, substitutionsMock);

        expect(result).toStrictEqual({
            'from:Mat': '@mateusz',
        });
    });

    test('when query has a substitution and it changed', () => {
        const userTypedQuery = 'foo from:Johnny';
        const substitutionsMock = {
            'from:Steven': '@steven',
        };

        const result = getUpdatedSubstitutionsMap(userTypedQuery, substitutionsMock);

        expect(result).toStrictEqual({});
    });

    test('when query has multiple substitutions and some changed but some stayed', () => {
        // cspell:disable-next-line
        const userTypedQuery = 'from:Johnny to:Steven category:Fruitzzzz';
        const substitutionsMock = {
            'from:Johnny': '@johnny',
            'to:Steven': '@steven',
            'from:OldName': '@oldName',
            'category:Fruit': '123456',
        };

        const result = getUpdatedSubstitutionsMap(userTypedQuery, substitutionsMock);

        expect(result).toStrictEqual({
            'from:Johnny': '@johnny',
            'to:Steven': '@steven',
        });
    });

    test('when query has duplicate workspace names with indexed substitution keys', () => {
        const userTypedQuery = 'workspace:"Test Workspace","Test Workspace"';
        const substitutionsMock = {
            'policyID:Test Workspace': 'policyA',
            'policyID:Test Workspace:1': 'policyB',
            'policyID:Test Workspace:2': 'policyC',
        };

        const result = getUpdatedSubstitutionsMap(userTypedQuery, substitutionsMock);

        expect(result).toStrictEqual({
            'policyID:Test Workspace': 'policyA',
            'policyID:Test Workspace:1': 'policyB',
        });
    });

    test('preserves earlier duplicate substitutions when a trailing filter contains pasted Unicode whitespace', () => {
        // Given two selected account IDs sharing the same display name and a trailing filter with a pasted em space
        const substitutionsMock = {
            'from:alice': '123',
            'from:alice:1': '456',
        };

        // When the substitution map updates during the edit and the user then finishes typing the next filter
        const updatedSubstitutions = getUpdatedSubstitutionsMap('from:alice,alice to:\u2003', substitutionsMock);
        const submittedQuery = getQueryWithSubstitutions('from:alice,alice to:bob', updatedSubstitutions);

        // Then both selected account IDs survive the edit and are substituted on submit
        expect(updatedSubstitutions).toStrictEqual(substitutionsMock);
        expect(submittedQuery).toBe('from:123,456 to:bob');
    });

    test('preserves canonical filter substitutions alongside non-SearchFilterKey tokens and drops non-SearchFilterKey entries', () => {
        // Given a query mixing a non-canonical uppercase key with a valid selected filter
        const substitutionsMock = {
            'TAXRATE:20': 'tax_id_20',
            'from:alice': '123',
        };

        // When updating and applying substitutions at the SearchFilterKey boundary
        const updatedSubstitutions = getUpdatedSubstitutionsMap('TAXRATE:20 from:alice', substitutionsMock);
        const submittedQuery = getQueryWithSubstitutions('TAXRATE:20 from:alice', updatedSubstitutions);

        // Then the valid filter substitution survives and substitutes while the non-SearchFilterKey entry is ignored
        expect(updatedSubstitutions).toStrictEqual({'from:alice': '123'});
        expect(submittedQuery).toBe('TAXRATE:20 from:123');
    });
});

describe('template export queries', () => {
    it.each([
        ['exported-to-template:NetSuite -exported-to:NetSuite', '-exported-to:NetSuite'],
        ['exported-to:NetSuite -exported-to-template:NetSuite', '-exported-to-template:NetSuite'],
    ])('keeps the remaining destination unchanged when editing %s', (originalQuery, editedQuery) => {
        // Given an editable query with separate integration and template keys
        expect(getQueryWithSubstitutions(originalQuery, {})).toBe(originalQuery);
        // When removing one destination
        const substitutions = getUpdatedSubstitutionsMap(editedQuery, {});
        // Then the remaining destination keeps its identity
        expect(getQueryWithSubstitutions(editedQuery, substitutions)).toBe(editedQuery);
    });
});
