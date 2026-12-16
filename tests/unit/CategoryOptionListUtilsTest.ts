/* eslint-disable @typescript-eslint/naming-convention */
import {getCategoryListSections, getCategoryOptionTree, sortCategories} from '@libs/CategoryOptionListUtils';
import type {Category, CategoryTreeSection} from '@libs/CategoryOptionListUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import type {PolicyCategories} from '@src/types/onyx';
import type {PendingAction} from '@src/types/onyx/OnyxCommon';

import {localeCompare, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const makeCategory = (name: string, glCode: string): PolicyCategories[string] => ({
    enabled: true,
    name,
    unencodedName: name,
    areCommentsRequired: false,
    'GL Code': glCode,
    externalID: '',
    origin: '',
    pendingAction: undefined,
});

describe('CategoryOptionListUtils', () => {
    beforeAll(() => {
        IntlStore.load(CONST.LOCALES.DEFAULT);
        return waitForBatchedUpdates();
    });
    it('getCategoryListSections()', () => {
        const search = 'Food';
        const emptySearch = '';
        const wrongSearch = 'bla bla';
        const employeeSearch = 'Employee Office';
        const recentlyUsedCategories = ['Taxi', 'Restaurant'];
        const selectedOptions: Category[] = [
            {
                name: 'Medical',
                enabled: true,
            },
        ];
        const smallCategoriesList: PolicyCategories = {
            Taxi: {
                enabled: false,
                name: 'Taxi',
                unencodedName: 'Taxi',
                areCommentsRequired: false,
                'GL Code': '',
                externalID: '',
                origin: '',
                pendingAction: undefined,
            },
            Restaurant: {
                enabled: true,
                name: 'Restaurant',
                unencodedName: 'Restaurant',
                areCommentsRequired: false,
                'GL Code': '',
                externalID: '',
                origin: '',
                pendingAction: 'delete',
            },
            Food: {
                enabled: true,
                name: 'Food',
                unencodedName: 'Food',
                areCommentsRequired: false,
                'GL Code': '',
                externalID: '',
                origin: '',
                pendingAction: undefined,
            },
            'Food: Meat': {
                enabled: true,
                name: 'Food: Meat',
                unencodedName: 'Food: Meat',
                areCommentsRequired: false,
                'GL Code': '',
                externalID: '',
                origin: '',
                pendingAction: undefined,
            },
            'Employee Meals Office': {
                enabled: true,
                name: 'Employee Meals Office',
                unencodedName: 'Employee Meals Office',
                areCommentsRequired: false,
                'GL Code': '',
                externalID: '',
                origin: '',
                pendingAction: undefined,
            },
        };
        const smallResultList: CategoryTreeSection[] = [
            {
                title: '',
                sectionIndex: 2,
                data: [
                    {
                        text: 'Employee Meals Office',
                        keyForList: 'Employee Meals Office',
                        searchText: 'Employee Meals Office',
                        tooltipText: 'Employee Meals Office',
                        isDisabled: false,
                        isSelected: false,
                        pendingAction: undefined,
                    },
                    {
                        text: 'Food',
                        keyForList: 'Food',
                        searchText: 'Food',
                        tooltipText: 'Food',
                        isDisabled: false,
                        isSelected: false,
                        pendingAction: undefined,
                    },
                    {
                        text: '    Meat',
                        keyForList: 'Food: Meat',
                        searchText: 'Food: Meat',
                        tooltipText: 'Food: Meat',
                        isDisabled: false,
                        isSelected: false,
                        pendingAction: undefined,
                    },
                    {
                        text: 'Restaurant',
                        keyForList: 'Restaurant',
                        searchText: 'Restaurant',
                        tooltipText: 'Restaurant',
                        isDisabled: true,
                        isSelected: false,
                        pendingAction: 'delete',
                    },
                ],
            },
        ];
        const smallSearchResultList: CategoryTreeSection[] = [
            {
                title: '',
                sectionIndex: 0,
                data: [
                    {
                        text: 'Food',
                        keyForList: 'Food',
                        searchText: 'Food',
                        tooltipText: 'Food',
                        isDisabled: false,
                        isSelected: false,
                        pendingAction: undefined,
                    },
                    {
                        text: '    Meat',
                        keyForList: 'Food: Meat',
                        searchText: 'Food: Meat',
                        tooltipText: 'Food: Meat',
                        isDisabled: false,
                        isSelected: false,
                        pendingAction: undefined,
                    },
                ],
            },
        ];
        const smallWrongSearchResultList: CategoryTreeSection[] = [
            {
                title: '',
                data: [],
                sectionIndex: 0,
            },
        ];
        const largeCategoriesList: PolicyCategories = {
            Taxi: {
                enabled: false,
                name: 'Taxi',
                unencodedName: 'Taxi',
                areCommentsRequired: false,
                'GL Code': '',
                externalID: '',
                origin: '',
            },
            Restaurant: {
                enabled: true,
                name: 'Restaurant',
                unencodedName: 'Restaurant',
                areCommentsRequired: false,
                'GL Code': '',
                externalID: '',
                origin: '',
            },
            Food: {
                enabled: true,
                name: 'Food',
                unencodedName: 'Food',
                areCommentsRequired: false,
                'GL Code': '',
                externalID: '',
                origin: '',
            },
            'Food: Meat': {
                enabled: true,
                name: 'Food: Meat',
                unencodedName: 'Food: Meat',
                areCommentsRequired: false,
                'GL Code': '',
                externalID: '',
                origin: '',
            },
            'Food: Milk': {
                enabled: true,
                name: 'Food: Milk',
                unencodedName: 'Food: Milk',
                areCommentsRequired: false,
                'GL Code': '',
                externalID: '',
                origin: '',
            },
            'Food: Vegetables': {
                enabled: false,
                name: 'Food: Vegetables',
                unencodedName: 'Food: Vegetables',
                areCommentsRequired: false,
                'GL Code': '',
                externalID: '',
                origin: '',
            },
            'Cars: Audi': {
                enabled: true,
                name: 'Cars: Audi',
                unencodedName: 'Cars: Audi',
                areCommentsRequired: false,
                'GL Code': '',
                externalID: '',
                origin: '',
            },
            'Cars: BMW': {
                enabled: false,
                name: 'Cars: BMW',
                unencodedName: 'Cars: BMW',
                areCommentsRequired: false,
                'GL Code': '',
                externalID: '',
                origin: '',
            },
            'Cars: Mercedes-Benz': {
                enabled: true,
                name: 'Cars: Mercedes-Benz',
                unencodedName: 'Cars: Mercedes-Benz',
                areCommentsRequired: false,
                'GL Code': '',
                externalID: '',
                origin: '',
            },
            Medical: {
                enabled: false,
                name: 'Medical',
                unencodedName: 'Medical',
                areCommentsRequired: false,
                'GL Code': '',
                externalID: '',
                origin: '',
            },
            'Travel: Meals': {
                enabled: true,
                name: 'Travel: Meals',
                unencodedName: 'Travel: Meals',
                areCommentsRequired: false,
                'GL Code': '',
                externalID: '',
                origin: '',
            },
            'Travel: Meals: Breakfast': {
                enabled: true,
                name: 'Travel: Meals: Breakfast',
                unencodedName: 'Travel: Meals: Breakfast',
                areCommentsRequired: false,
                'GL Code': '',
                externalID: '',
                origin: '',
            },
            'Travel: Meals: Dinner': {
                enabled: false,
                name: 'Travel: Meals: Dinner',
                unencodedName: 'Travel: Meals: Dinner',
                areCommentsRequired: false,
                'GL Code': '',
                externalID: '',
                origin: '',
            },
            'Travel: Meals: Lunch': {
                enabled: true,
                name: 'Travel: Meals: Lunch',
                unencodedName: 'Travel: Meals: Lunch',
                areCommentsRequired: false,
                'GL Code': '',
                externalID: '',
                origin: '',
            },
            Entertainment: {
                enabled: true,
                name: 'Entertainment',
                unencodedName: 'Entertainment',
                areCommentsRequired: false,
                'GL Code': '',
                externalID: '',
                origin: '',
            },
            'Office Supplies': {
                enabled: true,
                name: 'Office Supplies',
                unencodedName: 'Office Supplies',
                areCommentsRequired: false,
                'GL Code': '',
                externalID: '',
                origin: '',
            },
            Utilities: {
                enabled: true,
                name: 'Utilities',
                unencodedName: 'Utilities',
                areCommentsRequired: false,
                'GL Code': '',
                externalID: '',
                origin: '',
            },
        };
        const largeResultList: CategoryTreeSection[] = [
            {
                title: '',
                sectionIndex: 1,
                data: [
                    {
                        text: 'Medical',
                        keyForList: 'Medical',
                        searchText: 'Medical',
                        tooltipText: 'Medical',
                        isDisabled: true,
                        isSelected: true,
                        pendingAction: undefined,
                    },
                ],
            },
            {
                title: 'Recent',
                sectionIndex: 3,
                data: [
                    {
                        text: 'Restaurant',
                        keyForList: 'Restaurant',
                        searchText: 'Restaurant',
                        tooltipText: 'Restaurant',
                        isDisabled: false,
                        isSelected: false,
                        pendingAction: undefined,
                    },
                ],
            },
            {
                title: 'All',
                sectionIndex: 4,
                data: [
                    {
                        text: 'Cars',
                        keyForList: 'Cars',
                        searchText: 'Cars',
                        tooltipText: 'Cars',
                        isDisabled: true,
                        isSelected: false,
                        pendingAction: undefined,
                        shouldHideSelectionButton: true,
                    },
                    {
                        text: '    Audi',
                        keyForList: 'Cars: Audi',
                        searchText: 'Cars: Audi',
                        tooltipText: 'Cars: Audi',
                        isDisabled: false,
                        isSelected: false,
                        pendingAction: undefined,
                    },
                    {
                        text: '    Mercedes-Benz',
                        keyForList: 'Cars: Mercedes-Benz',
                        searchText: 'Cars: Mercedes-Benz',
                        tooltipText: 'Cars: Mercedes-Benz',
                        isDisabled: false,
                        isSelected: false,
                        pendingAction: undefined,
                    },
                    {
                        text: 'Entertainment',
                        keyForList: 'Entertainment',
                        searchText: 'Entertainment',
                        tooltipText: 'Entertainment',
                        isDisabled: false,
                        isSelected: false,
                        pendingAction: undefined,
                    },
                    {
                        text: 'Food',
                        keyForList: 'Food',
                        searchText: 'Food',
                        tooltipText: 'Food',
                        isDisabled: false,
                        isSelected: false,
                        pendingAction: undefined,
                    },
                    {
                        text: '    Meat',
                        keyForList: 'Food: Meat',
                        searchText: 'Food: Meat',
                        tooltipText: 'Food: Meat',
                        isDisabled: false,
                        isSelected: false,
                        pendingAction: undefined,
                    },
                    {
                        text: '    Milk',
                        keyForList: 'Food: Milk',
                        searchText: 'Food: Milk',
                        tooltipText: 'Food: Milk',
                        isDisabled: false,
                        isSelected: false,
                        pendingAction: undefined,
                    },
                    {
                        text: 'Office Supplies',
                        keyForList: 'Office Supplies',
                        searchText: 'Office Supplies',
                        tooltipText: 'Office Supplies',
                        isDisabled: false,
                        isSelected: false,
                        pendingAction: undefined,
                    },
                    {
                        text: 'Restaurant',
                        keyForList: 'Restaurant',
                        searchText: 'Restaurant',
                        tooltipText: 'Restaurant',
                        isDisabled: false,
                        isSelected: false,
                        pendingAction: undefined,
                    },
                    {
                        text: 'Travel',
                        keyForList: 'Travel',
                        searchText: 'Travel',
                        tooltipText: 'Travel',
                        isDisabled: true,
                        isSelected: false,
                        pendingAction: undefined,
                        shouldHideSelectionButton: true,
                    },
                    {
                        text: '    Meals',
                        keyForList: 'Travel: Meals',
                        searchText: 'Travel: Meals',
                        tooltipText: 'Travel: Meals',
                        isDisabled: false,
                        isSelected: false,
                        pendingAction: undefined,
                    },
                    {
                        text: '        Breakfast',
                        keyForList: 'Travel: Meals: Breakfast',
                        searchText: 'Travel: Meals: Breakfast',
                        tooltipText: 'Travel: Meals: Breakfast',
                        isDisabled: false,
                        isSelected: false,
                        pendingAction: undefined,
                    },
                    {
                        text: '        Lunch',
                        keyForList: 'Travel: Meals: Lunch',
                        searchText: 'Travel: Meals: Lunch',
                        tooltipText: 'Travel: Meals: Lunch',
                        isDisabled: false,
                        isSelected: false,
                        pendingAction: undefined,
                    },
                    {
                        text: 'Utilities',
                        keyForList: 'Utilities',
                        searchText: 'Utilities',
                        tooltipText: 'Utilities',
                        isDisabled: false,
                        isSelected: false,
                        pendingAction: undefined,
                    },
                ],
            },
        ];
        const largeSearchResultList: CategoryTreeSection[] = [
            {
                title: '',
                sectionIndex: 0,
                data: [
                    {
                        text: 'Food',
                        keyForList: 'Food',
                        searchText: 'Food',
                        tooltipText: 'Food',
                        isDisabled: false,
                        isSelected: false,
                        pendingAction: undefined,
                    },
                    {
                        text: '    Meat',
                        keyForList: 'Food: Meat',
                        searchText: 'Food: Meat',
                        tooltipText: 'Food: Meat',
                        isDisabled: false,
                        isSelected: false,
                        pendingAction: undefined,
                    },
                    {
                        text: '    Milk',
                        keyForList: 'Food: Milk',
                        searchText: 'Food: Milk',
                        tooltipText: 'Food: Milk',
                        isDisabled: false,
                        isSelected: false,
                        pendingAction: undefined,
                    },
                ],
            },
        ];
        const largeWrongSearchResultList: CategoryTreeSection[] = [
            {
                title: '',
                sectionIndex: 0,
                data: [],
            },
        ];
        const emptyCategoriesList = {};
        const emptySelectedResultList: CategoryTreeSection[] = [
            {
                title: '',
                sectionIndex: 0,
                data: [
                    {
                        text: 'Medical',
                        keyForList: 'Medical',
                        searchText: 'Medical',
                        tooltipText: 'Medical',
                        isDisabled: true,
                        isSelected: true,
                        pendingAction: undefined,
                    },
                ],
            },
        ];

        const employeeSearchResultList: CategoryTreeSection[] = [
            {
                title: '',
                sectionIndex: 0,
                data: [
                    {
                        text: 'Employee Meals Office',
                        keyForList: 'Employee Meals Office',
                        searchText: 'Employee Meals Office',
                        tooltipText: 'Employee Meals Office',
                        isDisabled: false,
                        isSelected: false,
                        pendingAction: undefined,
                    },
                ],
            },
        ];

        const smallResult = getCategoryListSections({
            searchValue: emptySearch,
            localeCompare,
            categories: smallCategoriesList,
            translate: translateLocal,
        });
        expect(smallResult).toStrictEqual(smallResultList);

        const smallSearchResult = getCategoryListSections({searchValue: search, categories: smallCategoriesList, localeCompare, translate: translateLocal});
        expect(smallSearchResult).toStrictEqual(smallSearchResultList);

        const smallWrongSearchResult = getCategoryListSections({searchValue: wrongSearch, categories: smallCategoriesList, localeCompare, translate: translateLocal});
        expect(smallWrongSearchResult).toStrictEqual(smallWrongSearchResultList);

        const employeeSearchResult = getCategoryListSections({searchValue: employeeSearch, categories: smallCategoriesList, localeCompare, translate: translateLocal});
        expect(employeeSearchResult).toStrictEqual(employeeSearchResultList);

        const largeResult = getCategoryListSections({
            searchValue: emptySearch,
            selectedOptions,
            categories: largeCategoriesList,
            recentlyUsedCategories,
            localeCompare,
            translate: translateLocal,
        });
        expect(largeResult).toStrictEqual(largeResultList);

        const largeSearchResult = getCategoryListSections({
            searchValue: search,
            selectedOptions,
            categories: largeCategoriesList,
            recentlyUsedCategories,
            localeCompare,
            translate: translateLocal,
        });
        expect(largeSearchResult).toStrictEqual(largeSearchResultList);

        const largeWrongSearchResult = getCategoryListSections({
            searchValue: wrongSearch,
            selectedOptions,
            categories: largeCategoriesList,
            recentlyUsedCategories,
            localeCompare,
            translate: translateLocal,
        });
        expect(largeWrongSearchResult).toStrictEqual(largeWrongSearchResultList);

        const emptyResult = getCategoryListSections({searchValue: search, selectedOptions, categories: emptyCategoriesList, localeCompare, translate: translateLocal});
        expect(emptyResult).toStrictEqual(emptySelectedResultList);
    });

    it('getCategoryOptionTree()', () => {
        const categories = {
            Meals: {
                enabled: true,
                name: 'Meals',
            },
            Restaurant: {
                enabled: true,
                name: 'Restaurant',
            },
            Food: {
                enabled: true,
                name: 'Food',
            },
            'Food: Meat': {
                enabled: true,
                name: 'Food: Meat',
            },
            'Food: Milk': {
                enabled: true,
                name: 'Food: Milk',
            },
            'Cars: Audi': {
                enabled: true,
                name: 'Cars: Audi',
            },
            'Cars: Mercedes-Benz': {
                enabled: true,
                name: 'Cars: Mercedes-Benz',
            },
            'Travel: Meals': {
                enabled: true,
                name: 'Travel: Meals',
            },
            'Travel: Meals: Breakfast': {
                enabled: true,
                name: 'Travel: Meals: Breakfast',
            },
            'Travel: Meals: Lunch': {
                enabled: true,
                name: 'Travel: Meals: Lunch',
            },
            Plain: {
                enabled: true,
                name: 'Plain',
            },
            Audi: {
                enabled: true,
                name: 'Audi',
            },
            Health: {
                enabled: true,
                name: 'Health',
            },
            'A: B: C': {
                enabled: true,
                name: 'A: B: C',
            },
            'A: B: C: D: E': {
                enabled: true,
                name: 'A: B: C: D: E',
            },
        };
        const result = [
            {
                text: 'Meals',
                keyForList: 'Meals',
                searchText: 'Meals',
                tooltipText: 'Meals',
                isDisabled: false,
                isSelected: false,
                pendingAction: undefined,
            },
            {
                text: 'Restaurant',
                keyForList: 'Restaurant',
                searchText: 'Restaurant',
                tooltipText: 'Restaurant',
                isDisabled: false,
                isSelected: false,
                pendingAction: undefined,
            },
            {
                text: 'Food',
                keyForList: 'Food',
                searchText: 'Food',
                tooltipText: 'Food',
                isDisabled: false,
                isSelected: false,
                pendingAction: undefined,
            },
            {
                text: '    Meat',
                keyForList: 'Food: Meat',
                searchText: 'Food: Meat',
                tooltipText: 'Food: Meat',
                isDisabled: false,
                isSelected: false,
                pendingAction: undefined,
            },
            {
                text: '    Milk',
                keyForList: 'Food: Milk',
                searchText: 'Food: Milk',
                tooltipText: 'Food: Milk',
                isDisabled: false,
                isSelected: false,
                pendingAction: undefined,
            },
            {
                text: 'Cars',
                keyForList: 'Cars',
                searchText: 'Cars',
                tooltipText: 'Cars',
                isDisabled: true,
                isSelected: false,
                pendingAction: undefined,
                shouldHideSelectionButton: true,
            },
            {
                text: '    Audi',
                keyForList: 'Cars: Audi',
                searchText: 'Cars: Audi',
                tooltipText: 'Cars: Audi',
                isDisabled: false,
                isSelected: false,
                pendingAction: undefined,
            },
            {
                text: '    Mercedes-Benz',
                keyForList: 'Cars: Mercedes-Benz',
                searchText: 'Cars: Mercedes-Benz',
                tooltipText: 'Cars: Mercedes-Benz',
                isDisabled: false,
                isSelected: false,
                pendingAction: undefined,
            },
            {
                text: 'Travel',
                keyForList: 'Travel',
                searchText: 'Travel',
                tooltipText: 'Travel',
                isDisabled: true,
                isSelected: false,
                pendingAction: undefined,
                shouldHideSelectionButton: true,
            },
            {
                text: '    Meals',
                keyForList: 'Travel: Meals',
                searchText: 'Travel: Meals',
                tooltipText: 'Travel: Meals',
                isDisabled: false,
                isSelected: false,
                pendingAction: undefined,
            },
            {
                text: '        Breakfast',
                keyForList: 'Travel: Meals: Breakfast',
                searchText: 'Travel: Meals: Breakfast',
                tooltipText: 'Travel: Meals: Breakfast',
                isDisabled: false,
                isSelected: false,
                pendingAction: undefined,
            },
            {
                text: '        Lunch',
                keyForList: 'Travel: Meals: Lunch',
                searchText: 'Travel: Meals: Lunch',
                tooltipText: 'Travel: Meals: Lunch',
                isDisabled: false,
                isSelected: false,
                pendingAction: undefined,
            },
            {
                text: 'Plain',
                keyForList: 'Plain',
                searchText: 'Plain',
                tooltipText: 'Plain',
                isDisabled: false,
                isSelected: false,
                pendingAction: undefined,
            },
            {
                text: 'Audi',
                keyForList: 'Audi',
                searchText: 'Audi',
                tooltipText: 'Audi',
                isDisabled: false,
                isSelected: false,
                pendingAction: undefined,
            },
            {
                text: 'Health',
                keyForList: 'Health',
                searchText: 'Health',
                tooltipText: 'Health',
                isDisabled: false,
                isSelected: false,
                pendingAction: undefined,
            },
            {
                text: 'A',
                keyForList: 'A',
                searchText: 'A',
                tooltipText: 'A',
                isDisabled: true,
                isSelected: false,
                pendingAction: undefined,
                shouldHideSelectionButton: true,
            },
            {
                text: '    B',
                keyForList: 'A: B',
                searchText: 'A: B',
                tooltipText: 'A: B',
                isDisabled: true,
                isSelected: false,
                pendingAction: undefined,
                shouldHideSelectionButton: true,
            },
            {
                text: '        C',
                keyForList: 'A: B: C',
                searchText: 'A: B: C',
                tooltipText: 'A: B: C',
                isDisabled: false,
                isSelected: false,
                pendingAction: undefined,
            },
            {
                text: '            D',
                keyForList: 'A: B: C: D',
                searchText: 'A: B: C: D',
                tooltipText: 'A: B: C: D',
                isDisabled: true,
                isSelected: false,
                pendingAction: undefined,
                shouldHideSelectionButton: true,
            },
            {
                text: '                E',
                keyForList: 'A: B: C: D: E',
                searchText: 'A: B: C: D: E',
                tooltipText: 'A: B: C: D: E',
                isDisabled: false,
                isSelected: false,
                pendingAction: undefined,
            },
        ];
        expect(getCategoryOptionTree(categories)).toStrictEqual(result);
    });

    it('handles colon‑only category names', () => {
        const categories = {
            ':': {
                enabled: true,
                name: ':',
            },
            '::': {
                enabled: true,
                name: '::',
            },
            '  :  ': {
                enabled: true,
                name: '  :  ',
            },
            'Normal:Category': {
                enabled: true,
                name: 'Normal:Category',
            },
        };

        const result = getCategoryOptionTree(categories);

        // The colon-only categories should appear as top‑level leaf items (no indentation)
        // They should have the exact name as both text and searchText.
        expect(result).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    text: ':',
                    keyForList: ':',
                    searchText: ':',
                    isDisabled: false,
                }),
                expect.objectContaining({
                    text: '::',
                    keyForList: '::',
                    searchText: '::',
                    isDisabled: false,
                }),
                expect.objectContaining({
                    text: ':',
                    keyForList: '  :  ',
                    searchText: '  :  ',
                    isDisabled: false,
                }),
                expect.objectContaining({
                    text: 'Normal',
                    keyForList: 'Normal',
                    searchText: 'Normal',
                    isDisabled: true,
                }),
                expect.objectContaining({
                    text: '    Category',
                    keyForList: 'Normal:Category',
                    searchText: 'Normal:Category',
                    isDisabled: false,
                }),
            ]),
        );
    });

    it('sortCategories', () => {
        const categoriesIncorrectOrdering = {
            Taxi: {
                name: 'Taxi',
                enabled: false,
            },
            'Test1: Sub-test2': {
                name: 'Test1: Sub-test2',
                enabled: true,
            },
            'Test: Test1: Sub-test4': {
                name: 'Test: Test1: Sub-test4',
                enabled: true,
            },
            Taxes: {
                name: 'Taxes',
                enabled: true,
            },
            Test: {
                name: 'Test',
                enabled: true,
                pendingAction: 'delete' as PendingAction,
            },
            Test1: {
                name: 'Test1',
                enabled: true,
            },
            'Travel: Nested-Travel': {
                name: 'Travel: Nested-Travel',
                enabled: true,
            },
            'Test1: Sub-test1': {
                name: 'Test1: Sub-test1',
                enabled: true,
            },
            'Test: Test1': {
                name: 'Test: Test1',
                enabled: true,
            },
            'Test: Test1: Sub-test1': {
                name: 'Test: Test1: Sub-test1',
                enabled: true,
            },
            'Test: Test1: Sub-test3': {
                name: 'Test: Test1: Sub-test3',
                enabled: false,
            },
            'Test: Test1: Sub-test2': {
                name: 'Test: Test1: Sub-test2',
                enabled: true,
            },
            'Test: Test2': {
                name: 'Test: Test2',
                enabled: true,
            },
            Travel: {
                name: 'Travel',
                enabled: true,
            },
            Utilities: {
                name: 'Utilities',
                enabled: true,
            },
            'Test: Test3: Sub-test1': {
                name: 'Test: Test3: Sub-test1',
                enabled: true,
            },
            'Test1: Sub-test3': {
                name: 'Test1: Sub-test3',
                enabled: true,
            },
        };
        const result = [
            {
                name: 'Taxes',
                enabled: true,
                pendingAction: undefined,
            },
            {
                name: 'Taxi',
                enabled: false,
                pendingAction: undefined,
            },
            {
                name: 'Test',
                enabled: true,
                pendingAction: 'delete',
            },
            {
                name: 'Test: Test1',
                enabled: true,
                pendingAction: undefined,
            },
            {
                name: 'Test: Test1: Sub-test1',
                enabled: true,
                pendingAction: undefined,
            },
            {
                name: 'Test: Test1: Sub-test2',
                enabled: true,
                pendingAction: undefined,
            },
            {
                name: 'Test: Test1: Sub-test3',
                enabled: false,
                pendingAction: undefined,
            },
            {
                name: 'Test: Test1: Sub-test4',
                enabled: true,
                pendingAction: undefined,
            },
            {
                name: 'Test: Test2',
                enabled: true,
                pendingAction: undefined,
            },
            {
                name: 'Test: Test3: Sub-test1',
                enabled: true,
                pendingAction: undefined,
            },
            {
                name: 'Test1',
                enabled: true,
                pendingAction: undefined,
            },
            {
                name: 'Test1: Sub-test1',
                enabled: true,
                pendingAction: undefined,
            },
            {
                name: 'Test1: Sub-test2',
                enabled: true,
                pendingAction: undefined,
            },
            {
                name: 'Test1: Sub-test3',
                enabled: true,
                pendingAction: undefined,
            },
            {
                name: 'Travel',
                enabled: true,
                pendingAction: undefined,
            },
            {
                name: 'Travel: Nested-Travel',
                enabled: true,
                pendingAction: undefined,
            },
            {
                name: 'Utilities',
                enabled: true,
                pendingAction: undefined,
            },
        ];
        const categoriesIncorrectOrdering2 = {
            'Cars: BMW': {
                enabled: false,
                name: 'Cars: BMW',
            },
            Medical: {
                enabled: false,
                name: 'Medical',
            },
            'Travel: Meals: Lunch': {
                enabled: true,
                name: 'Travel: Meals: Lunch',
            },
            'Cars: Mercedes-Benz': {
                enabled: true,
                name: 'Cars: Mercedes-Benz',
            },
            Food: {
                enabled: true,
                name: 'Food',
            },
            'Food: Meat': {
                enabled: true,
                name: 'Food: Meat',
            },
            'Travel: Meals: Dinner': {
                enabled: false,
                name: 'Travel: Meals: Dinner',
            },
            'Food: Vegetables': {
                enabled: false,
                name: 'Food: Vegetables',
            },
            Restaurant: {
                enabled: true,
                name: 'Restaurant',
            },
            Taxi: {
                enabled: false,
                name: 'Taxi',
            },
            'Food: Milk': {
                enabled: true,
                name: 'Food: Milk',
            },
            'Travel: Meals': {
                enabled: true,
                name: 'Travel: Meals',
            },
            'Travel: Meals: Breakfast': {
                enabled: true,
                name: 'Travel: Meals: Breakfast',
            },
            'Cars: Audi': {
                enabled: true,
                name: 'Cars: Audi',
            },
        };
        const result2 = [
            {
                enabled: true,
                name: 'Cars: Audi',
                pendingAction: undefined,
            },
            {
                enabled: false,
                name: 'Cars: BMW',
                pendingAction: undefined,
            },
            {
                enabled: true,
                name: 'Cars: Mercedes-Benz',
                pendingAction: undefined,
            },
            {
                enabled: true,
                name: 'Food',
                pendingAction: undefined,
            },
            {
                enabled: true,
                name: 'Food: Meat',
                pendingAction: undefined,
            },
            {
                enabled: true,
                name: 'Food: Milk',
                pendingAction: undefined,
            },
            {
                enabled: false,
                name: 'Food: Vegetables',
                pendingAction: undefined,
            },
            {
                enabled: false,
                name: 'Medical',
                pendingAction: undefined,
            },
            {
                enabled: true,
                name: 'Restaurant',
                pendingAction: undefined,
            },
            {
                enabled: false,
                name: 'Taxi',
                pendingAction: undefined,
            },
            {
                enabled: true,
                name: 'Travel: Meals',
                pendingAction: undefined,
            },
            {
                enabled: true,
                name: 'Travel: Meals: Breakfast',
                pendingAction: undefined,
            },
            {
                enabled: false,
                name: 'Travel: Meals: Dinner',
                pendingAction: undefined,
            },
            {
                enabled: true,
                name: 'Travel: Meals: Lunch',
                pendingAction: undefined,
            },
        ];
        const categoriesIncorrectOrdering3 = {
            'Movies: Mr. Nobody': {
                enabled: true,
                name: 'Movies: Mr. Nobody',
            },
            Movies: {
                enabled: true,
                name: 'Movies',
            },
            'House, M.D.': {
                enabled: true,
                name: 'House, M.D.',
            },
            'Dr. House': {
                enabled: true,
                name: 'Dr. House',
            },
            'Many.dots.on.the.way.': {
                enabled: true,
                name: 'Many.dots.on.the.way.',
            },
            'More.Many.dots.on.the.way.': {
                enabled: false,
                name: 'More.Many.dots.on.the.way.',
            },
        };
        const result3 = [
            {
                enabled: true,
                name: 'Dr. House',
                pendingAction: undefined,
            },
            {
                enabled: true,
                name: 'House, M.D.',
                pendingAction: undefined,
            },
            {
                enabled: true,
                name: 'Many.dots.on.the.way.',
                pendingAction: undefined,
            },
            {
                enabled: false,
                name: 'More.Many.dots.on.the.way.',
                pendingAction: undefined,
            },
            {
                enabled: true,
                name: 'Movies',
                pendingAction: undefined,
            },
            {
                enabled: true,
                name: 'Movies: Mr. Nobody',
                pendingAction: undefined,
            },
        ];

        expect(sortCategories(categoriesIncorrectOrdering, localeCompare)).toStrictEqual(result);
        expect(sortCategories(categoriesIncorrectOrdering2, localeCompare)).toStrictEqual(result2);
        expect(sortCategories(categoriesIncorrectOrdering3, localeCompare)).toStrictEqual(result3);
    });

    it('hides the selection button for a synthesized parent row that has no backing category (e.g. a recently used subcategory)', () => {
        // When only the child "Parent: Child" is passed in (as in the Recent section), the tree builder
        // synthesizes a "Parent" header row. That row has no backing category, so it is a structural header
        // and must not render a selection control (radio), while the real "Parent: Child" leaf still does.
        const recentlyUsedCategories = [{name: 'Parent: Child', enabled: true}];

        const result = getCategoryOptionTree(recentlyUsedCategories);

        expect(result).toStrictEqual([
            {
                text: 'Parent',
                keyForList: 'Parent',
                searchText: 'Parent',
                tooltipText: 'Parent',
                isDisabled: true,
                isSelected: false,
                pendingAction: undefined,
                shouldHideSelectionButton: true,
            },
            {
                text: '    Child',
                keyForList: 'Parent: Child',
                searchText: 'Parent: Child',
                tooltipText: 'Parent: Child',
                isDisabled: false,
                isSelected: false,
                pendingAction: undefined,
            },
        ]);
    });

    it('keeps the selection button for a real parent category (structural header only hides it)', () => {
        // When the parent "Parent" is a real backing category (as in the All section), its row is a genuine,
        // selectable category and must keep its selection control - even though it may be disabled.
        const categories = {
            Parent: {enabled: true, name: 'Parent'},
            'Parent: Child': {enabled: true, name: 'Parent: Child'},
        };

        const result = getCategoryOptionTree(categories);

        expect(result.at(0)?.shouldHideSelectionButton).toBeUndefined();
    });

    it('sortCategories keeps colon‑only categories', () => {
        const categories = {
            ':': {enabled: true, name: ':'},
            '::': {enabled: true, name: '::'},
            'Normal:Category': {enabled: true, name: 'Normal:Category'},
        };
        const sorted = sortCategories(categories, localeCompare);
        expect(sorted).toEqual([
            {name: ':', enabled: true, pendingAction: undefined},
            {name: '::', enabled: true, pendingAction: undefined},
            {name: 'Normal:Category', enabled: true, pendingAction: undefined},
        ]);
    });

    it('sortCategories skips categories without a name', () => {
        // Given a categories map with a partial entry that has no name, as left behind by an Onyx merge keyed by a renamed or deleted category
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- test-only: the malformed entry is the point of the test
        const categories = {
            Ghost: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
            Taxi: {enabled: true, name: 'Taxi'},
        } as unknown as Record<string, Category>;

        // When the categories are sorted
        const sorted = sortCategories(categories, localeCompare);

        // Then the nameless entry is dropped instead of crashing, and valid categories are kept
        expect(sorted).toEqual([{name: 'Taxi', enabled: true, pendingAction: undefined}]);
    });

    it('getCategoryListSections does not crash when a category has no name', () => {
        // Given policy categories with a partial entry that has no name
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- test-only: the malformed entry is the point of the test
        const categories = {
            Ghost: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
            Taxi: {enabled: true, name: 'Taxi'},
        } as unknown as PolicyCategories;

        // When the category picker sections are built
        const sections = getCategoryListSections({categories, localeCompare, translate: translateLocal});

        // Then only the valid category is listed
        const rows = sections.flatMap((section) => section.data);
        expect(rows.map((row) => row.searchText)).toEqual(['Taxi']);
    });

    it('shows the GL code only on the subcategory row when searching for a subcategory', () => {
        const categories: PolicyCategories = {
            Lunch: makeCategory('Lunch', '4100'),
            'Lunch: Sushi': makeCategory('Lunch: Sushi', '4200'),
        };

        const sections = getCategoryListSections({
            categories,
            searchValue: 'sushi',
            localeCompare,
            translate: translateLocal,
            shouldShowGLCode: true,
        });
        const rows = sections.flatMap((section) => section.data);
        const parentRow = rows.find((row) => row.searchText === 'Lunch');
        const childRow = rows.find((row) => row.searchText === 'Lunch: Sushi');

        expect(parentRow?.alternateText).toBeUndefined();
        expect(childRow?.alternateText).toBe('4200');
    });

    it('shows GL codes for both parent and child categories in the full list (no search)', () => {
        const categories: PolicyCategories = {
            Lunch: makeCategory('Lunch', '4100'),
            'Lunch: Sushi': makeCategory('Lunch: Sushi', '4200'),
        };

        const sections = getCategoryListSections({
            categories,
            localeCompare,
            translate: translateLocal,
            shouldShowGLCode: true,
        });
        const rows = sections.flatMap((section) => section.data);

        expect(rows.find((row) => row.searchText === 'Lunch')?.alternateText).toBe('4100');
        expect(rows.find((row) => row.searchText === 'Lunch: Sushi')?.alternateText).toBe('4200');
    });

    it('shows the GL code on the recently used subcategory but not on its synthesized parent header', () => {
        const categories: PolicyCategories = {'Lunch: Sushi': makeCategory('Lunch: Sushi', '4200'), Lunch: makeCategory('Lunch', '4100')};
        for (let index = 0; index < CONST.STANDARD_LIST_ITEM_LIMIT; index++) {
            categories[`Category ${index}`] = makeCategory(`Category ${index}`, `${1000 + index}`);
        }

        const sections = getCategoryListSections({
            categories,
            recentlyUsedCategories: ['Lunch: Sushi'],
            localeCompare,
            translate: translateLocal,
            shouldShowGLCode: true,
        });
        const recentRows = sections.find((section) => section.title === translateLocal('common.recent'))?.data ?? [];

        expect(recentRows.find((row) => row.searchText === 'Lunch')?.alternateText).toBeUndefined();
        expect(recentRows.find((row) => row.searchText === 'Lunch: Sushi')?.alternateText).toBe('4200');
    });

    it('marks a selected category that is also enabled and keeps its GL code', () => {
        const categories: PolicyCategories = {
            Food: makeCategory('Food', '5000'),
            Travel: makeCategory('Travel', '6000'),
        };
        const selectedOptions: Category[] = [{name: 'Food', enabled: true}];

        const sections = getCategoryListSections({
            categories,
            selectedOptions,
            localeCompare,
            translate: translateLocal,
            shouldShowGLCode: true,
        });
        const rows = sections.flatMap((section) => section.data);
        const foodRow = rows.find((row) => row.searchText === 'Food');

        expect(foodRow?.isSelected).toBe(true);
        expect(foodRow?.alternateText).toBe('5000');
    });

    it('deduplicates a category that is both selected and enabled in search results', () => {
        const categories: PolicyCategories = {
            Food: makeCategory('Food', '5000'),
            'Food: Meat': makeCategory('Food: Meat', '5100'),
        };
        const selectedOptions: Category[] = [{name: 'Food', enabled: true}];

        const sections = getCategoryListSections({
            categories,
            selectedOptions,
            searchValue: 'Food',
            localeCompare,
            translate: translateLocal,
            shouldShowGLCode: true,
        });
        const foodRows = sections.flatMap((section) => section.data).filter((row) => row.searchText === 'Food');

        expect(foodRows).toHaveLength(1);
        expect(foodRows.at(0)?.alternateText).toBe('5000');
    });

    it('does not show GL codes when the shouldShowGLCode flag is disabled', () => {
        const categories: PolicyCategories = {
            Lunch: makeCategory('Lunch', '4100'),
            'Lunch: Sushi': makeCategory('Lunch: Sushi', '4200'),
        };

        const sections = getCategoryListSections({
            categories,
            searchValue: 'sushi',
            localeCompare,
            translate: translateLocal,
        });
        const rows = sections.flatMap((section) => section.data);

        expect(rows.every((row) => row.alternateText === undefined)).toBe(true);
    });

    it('groups categories into Recent and All sections once the count reaches a custom searchInputThreshold', () => {
        // Given fewer enabled categories than the default limit, but as many as the custom threshold
        const categories: PolicyCategories = {
            Food: makeCategory('Food', '5000'),
            Travel: makeCategory('Travel', '6000'),
            Lodging: makeCategory('Lodging', '7000'),
        };

        // When building sections with the default threshold and with a threshold matching the category count
        const defaultSections = getCategoryListSections({categories, recentlyUsedCategories: ['Food'], localeCompare, translate: translateLocal});
        const customSections = getCategoryListSections({categories, recentlyUsedCategories: ['Food'], localeCompare, translate: translateLocal, searchInputThreshold: 3});

        // Then the default keeps a single untitled list, while the custom threshold splits it so the list matches the visible search input
        expect(defaultSections.map((section) => section.title)).toEqual(['']);
        expect(customSections.map((section) => section.title)).toEqual([translateLocal('common.recent'), translateLocal('common.all')]);
    });
    it('uses the first parent category with a matching name, preferring the selected one, when building parent rows', () => {
        // Given children listed before their parents, so the parent rows are built from the parent lookup, and two "Parent" entries where only the first is enabled
        const categories = [
            {name: 'Parent: Child', enabled: true},
            {name: 'Parent', enabled: true},
            {name: 'Parent', enabled: false},
            {name: 'Other: Child', enabled: true},
            {name: 'Other', enabled: true},
        ];

        // When the parent rows are built with "Other" selected twice, the first time with a pending delete
        const result = getCategoryOptionTree(categories, [
            {name: 'Other', enabled: true, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
            {name: 'Other', enabled: true},
        ]);

        // Then the "Parent" row resolves to the first, enabled entry, the same one Array.find returned
        const parentRow = result.find((row) => row.keyForList === 'Parent');
        expect(parentRow?.isSelected).toBe(false);
        expect(parentRow?.isDisabled).toBe(false);

        // And the "Other" row resolves its parent to the first selected entry, so it is selected and disabled by the pending delete
        const otherRow = result.find((row) => row.keyForList === 'Other');
        expect(otherRow?.isSelected).toBe(true);
        expect(otherRow?.isDisabled).toBe(true);
    });

    it('sortCategories keeps a subcategory whose segment matches a metadata key without overwriting its parent', () => {
        // Given a parent category and a subcategory named "name", which used to collide with the parent node metadata in the plain-object hierarchy
        const categories: Record<string, Category> = {
            'Parent: name': {enabled: true, name: 'Parent: name'},
            Parent: {enabled: true, name: 'Parent'},
        };

        // When sorting the categories
        const sorted = sortCategories(categories, localeCompare);

        // Then both the parent and subcategory are kept in hierarchy order
        expect(sorted).toStrictEqual([
            {name: 'Parent', enabled: true, pendingAction: undefined},
            {name: 'Parent: name', enabled: true, pendingAction: undefined},
        ]);
    });
});
