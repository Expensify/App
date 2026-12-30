import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import MoneyRequestViewReportFields from '@components/MoneyRequestReportView/MoneyRequestViewReportFields';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PopoverWithMeasuredContent from '@components/PopoverWithMeasuredContent';

import {deleteReportField, updateReportField} from '@libs/actions/Report';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';

import type * as NativeNavigation from '@react-navigation/native';

import React from 'react';
import {StyleSheet} from 'react-native';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import * as LHNTestUtils from '../utils/LHNTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

let mockShouldUseNarrowLayout = false;

jest.mock('@hooks/useResponsiveLayoutOnWideRHP', () => ({
    __esModule: true,
    default: () => ({
        shouldUseNarrowLayout: mockShouldUseNarrowLayout,
        shouldUseNarrowLayoutIgnoringWideRHP: mockShouldUseNarrowLayout,
        isSmallScreenWidth: mockShouldUseNarrowLayout,
        isInNarrowPaneModal: false,
        isWideRHPDisplayedOnWideLayout: !mockShouldUseNarrowLayout,
        isSuperWideRHPDisplayedOnWideLayout: false,
    }),
}));

jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: jest.fn((key: string) => key),
        numberFormat: jest.fn((num: number) => num.toString()),
        toLocaleDigit: jest.fn((digit: string) => digit),
        localeCompare: jest.fn((first: string, second: string) => first.localeCompare(second)),
    })),
);

jest.mock('@react-navigation/native', () => ({
    ...((): typeof NativeNavigation => jest.requireActual('@react-navigation/native'))(),
    useNavigation: jest.fn(() => ({navigate: jest.fn(), addListener: jest.fn(() => jest.fn())})),
    useIsFocused: jest.fn(() => true),
    useRoute: jest.fn(() => ({key: '', name: '', params: {reportID: '1'}})),
    // The option list is rendered outside a navigator here, so there is no focus cycle to refresh its snapshot on.
    useFocusEffect: jest.fn(),
}));

// The list field's dropdown is built on FilterPopupButton, which reads focus straight from @react-navigation/core.
jest.mock('@react-navigation/core', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/core'),
    useIsFocused: jest.fn(() => true),
}));

jest.mock('@libs/actions/Report', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/Report'),
    updateReportField: jest.fn(),
    deleteReportField: jest.fn(),
}));

const mockShowConfirmModal = jest.fn(() => Promise.resolve({action: 'CONFIRM'}));

jest.mock('@hooks/useConfirmModal', () => ({
    __esModule: true,
    default: () => ({showConfirmModal: mockShowConfirmModal}),
}));

TestHelper.setupGlobalFetchMock();

const policyID = 'policy_report_fields_grid';
const reportID = 'report_report_fields_grid';
const accountID = 1;

const buildTextField = (index: number): OnyxTypes.PolicyReportField => ({
    name: `Field${index}`,
    fieldID: `field${index}`,
    defaultValue: '',
    value: `Value${index}`,
    orderWeight: index,
    type: CONST.REPORT_FIELD_TYPES.TEXT,
    deletable: true,
    values: [],
    keys: [],
    externalIDs: [],
    disabledOptions: [],
    target: CONST.REPORT_FIELD_TARGETS.EXPENSE,
    isTax: false,
});

// An empty value is what `getFieldViolation` turns into a "<name> is required" violation.
const buildEmptyField = (): OnyxTypes.PolicyReportField => ({
    ...buildTextField(1),
    name: 'EmptyField',
    fieldID: 'emptyField',
    value: '',
});

const buildListField = (): OnyxTypes.PolicyReportField => ({
    ...buildTextField(1),
    name: 'ListField',
    fieldID: 'listField',
    type: CONST.REPORT_FIELD_TYPES.LIST,
    value: 'Option1',
    values: ['Option1', 'Option2'],
    disabledOptions: [false, false],
});

// A field the admin deleted from the workspace. The report keeps its own copy, so the value it already held is not lost.
const buildDeletedField = (): OnyxTypes.PolicyReportField => ({
    ...buildTextField(1),
    name: 'DeletedField',
    fieldID: 'deletedField',
    value: 'Old value',
});

/** Every flattened style currently on screen, so a test can assert that some node does (or does not) carry one. */
const getRenderedStyles = (): unknown[] => {
    const renderedStyles: unknown[] = [];
    for (const node of screen.UNSAFE_root.findAll(() => true)) {
        renderedStyles.push(StyleSheet.flatten(node.props.style));
    }
    return renderedStyles;
};

// `getTextInputIconContainerStyles` gives every icon container a full-height centred box, and `pr0` then strips the
// right half of its padding. That one-sided padding identifies the caret container.
const caretContainer = {height: '100%', paddingHorizontal: 11, paddingRight: 0};

const buildFieldList = (fieldCount: number): Record<string, OnyxTypes.PolicyReportField> => {
    const fieldList: Record<string, OnyxTypes.PolicyReportField> = {};
    for (let index = 1; index <= fieldCount; index++) {
        const field = buildTextField(index);
        fieldList[`expensify_${field.fieldID}`] = field;
    }
    return fieldList;
};

const buildPolicy = (fieldCount: number, extraFields: OnyxTypes.PolicyReportField[] = []): OnyxTypes.Policy => {
    const fieldList = buildFieldList(fieldCount);
    for (const field of extraFields) {
        fieldList[`expensify_${field.fieldID}`] = field;
    }

    return {
        ...LHNTestUtils.getFakePolicy(policyID, 'Policy'),
        type: CONST.POLICY.TYPE.TEAM,
        role: CONST.POLICY.ROLE.ADMIN,
        outputCurrency: CONST.CURRENCY.USD,
        areReportFieldsEnabled: true,
        areInvoiceFieldsEnabled: true,
        fieldList,
    };
};

const buildReport = (reportOnlyFields: OnyxTypes.PolicyReportField[] = []): OnyxTypes.Report => ({
    ...LHNTestUtils.getFakeReport([accountID, 2]),
    fieldList: Object.fromEntries(reportOnlyFields.map((field) => [`expensify_${field.fieldID}`, field])),
    reportID,
    type: CONST.REPORT.TYPE.EXPENSE,
    policyID,
    ownerAccountID: accountID,
    currency: CONST.CURRENCY.USD,
    stateNum: CONST.REPORT.STATE_NUM.OPEN,
    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
    total: 0,
});

const renderReportFields = async (
    fieldCount: number,
    extraFields: OnyxTypes.PolicyReportField[] = [],
    reportOnlyFields: OnyxTypes.PolicyReportField[] = [],
    options: {report?: Partial<OnyxTypes.Report>; policy?: Partial<OnyxTypes.Policy>; reportNameValuePairs?: OnyxTypes.ReportNameValuePairs} = {},
) => {
    const policy = {...buildPolicy(fieldCount, extraFields), ...options.policy};
    const report = {...buildReport(reportOnlyFields), ...options.report};

    await act(async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, report);
        if (options.reportNameValuePairs) {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, options.reportNameValuePairs);
        }
    });
    await waitForBatchedUpdatesWithAct();

    const rendered = render(
        <ComposeProviders components={[OnyxListItemProvider]}>
            <MoneyRequestViewReportFields
                report={report}
                policy={policy}
            />
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();

    return rendered;
};

describe('MoneyRequestViewReportFields', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS, evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS]});
        initOnyxDerivedValues();
        // Field violation copy comes from `translateLocal`, not the mocked `useLocalize`, so the locale has to be real.
        IntlStore.load('en');
        await waitForBatchedUpdatesWithAct();
    });

    beforeEach(async () => {
        mockShouldUseNarrowLayout = false;
        jest.clearAllMocks();
        await act(async () => {
            await TestHelper.signInWithTestUser(accountID);
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('shows up to three fields per row on a wide layout', async () => {
        // Given a report with 7 fields, a count that does not divide evenly into rows of three, because a partly
        // filled last row is the case that would regress if the chunking were off by one
        await renderReportFields(7);

        // When the fields are laid out on a wide layout
        // Then they occupy 3 rows, two full rows of three plus one holding the remaining field, which is what packing
        // the fields three to a row rather than stacking them produces
        expect(screen.getAllByTestId('reportFieldsRow')).toHaveLength(3);
    });

    it('shows one field per row on a narrow layout', async () => {
        // Given a narrow layout, where three fields side by side would each be too cramped to read
        mockShouldUseNarrowLayout = true;

        // When 4 fields are laid out
        await renderReportFields(4);

        // Then each one gets its own row, so the column count drops to 1 rather than staying at 3
        expect(screen.getAllByTestId('reportFieldsRow')).toHaveLength(4);
    });

    it('renders every field as an input holding its value', async () => {
        // Given a report with 2 fields that already hold values
        await renderReportFields(2);

        // When each field is looked up by its label
        // Then it is an input carrying the saved value, because the fields are edited in place now instead of being
        // rows that show the value and navigate to the editor page to change it
        expect(screen.getByLabelText('Field1')).toHaveProp('value', 'Value1');
        expect(screen.getByLabelText('Field2')).toHaveProp('value', 'Value2');
    });

    it('saves a value typed into a field without leaving the report', async () => {
        // Given a report with 2 fields
        await renderReportFields(2);

        // When a new value is typed into the first field and the field is left
        const input = screen.getByLabelText('Field1');
        fireEvent.changeText(input, 'Updated value');
        fireEvent(input, 'blur');
        await waitForBatchedUpdatesWithAct();

        // Then the value is saved from the report itself, with the old value passed along so the optimistic update can
        // be rolled back. This is the whole point of inline editing: no navigation to the editor page to change a value
        expect(updateReportField).toHaveBeenCalledTimes(1);
        expect(jest.mocked(updateReportField).mock.calls.at(0)?.at(0)).toMatchObject({
            reportField: {fieldID: 'field1', value: 'Updated value'},
            previousReportField: {fieldID: 'field1', value: 'Value1'},
        });
    });

    it('saves once when Enter is pressed and the field then loses focus', async () => {
        // Given a report with 2 fields
        await renderReportFields(2);

        // When a new value is typed and submitted with Enter, which on iOS and Android also blurs the input
        const input = screen.getByLabelText('Field1');
        fireEvent.changeText(input, 'Updated value');
        fireEvent(input, 'submitEditing');
        fireEvent(input, 'blur');
        await waitForBatchedUpdatesWithAct();

        // Then the value is saved only once, because each save posts its own system message to the report
        expect(updateReportField).toHaveBeenCalledTimes(1);
        expect(jest.mocked(updateReportField).mock.calls.at(0)?.at(0)).toMatchObject({
            reportField: {fieldID: 'field1', value: 'Updated value'},
        });
    });

    it('saves an empty value when a text field is cleared', async () => {
        // Given a report with 2 text fields that already hold values
        await renderReportFields(2);

        // When the first field is emptied and left
        const input = screen.getByLabelText('Field1');
        fireEvent.changeText(input, '');
        fireEvent(input, 'blur');
        await waitForBatchedUpdatesWithAct();

        // Then the empty value is saved, because OldDot lets a text field be cleared and the report history then shows
        // `removed Field1 (previously "Value1")`
        expect(updateReportField).toHaveBeenCalledTimes(1);
        expect(jest.mocked(updateReportField).mock.calls.at(0)?.at(0)).toMatchObject({
            reportField: {fieldID: 'field1', value: ''},
            previousReportField: {fieldID: 'field1', value: 'Value1'},
        });
    });

    it('saves an empty value rather than whitespace when a text field is left holding only spaces', async () => {
        // Given a report with 2 text fields that already hold values
        await renderReportFields(2);

        // When the first field is replaced with spaces and left
        const input = screen.getByLabelText('Field1');
        fireEvent.changeText(input, '   ');
        fireEvent(input, 'blur');
        await waitForBatchedUpdatesWithAct();

        // Then an empty value is saved, so the report never stores a value that looks empty but is not
        expect(updateReportField).toHaveBeenCalledTimes(1);
        expect(jest.mocked(updateReportField).mock.calls.at(0)?.at(0)).toMatchObject({
            reportField: {fieldID: 'field1', value: ''},
        });
    });

    it('does not save when the option a list field already holds is picked again', async () => {
        // Given a list field already set to Option1
        await renderReportFields(1, [buildListField()]);

        // When the dropdown is opened and that same option is picked
        fireEvent.press(screen.getByLabelText('ListField'));
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getByTestId('base-list-item-Option1'));
        await waitForBatchedUpdatesWithAct();

        // Then no update is sent, because a re-pick is not an edit and saving it would put a pointless entry in the
        // report history and mark the field as recently used for a value the user never actually changed
        expect(updateReportField).not.toHaveBeenCalled();
    });

    it('does not save when the value is left unchanged', async () => {
        // Given a report with 2 fields that already hold values
        await renderReportFields(2);

        // When a field is focused and left without typing, which happens constantly as the user tabs through a row
        const input = screen.getByLabelText('Field1');
        fireEvent(input, 'blur');
        await waitForBatchedUpdatesWithAct();

        // Then nothing is saved, because blur is the save trigger now and merely passing through a field must not
        // cost a write
        expect(updateReportField).not.toHaveBeenCalled();
    });

    it('edits the raw value of a text field whose default refers to another field', async () => {
        // Given a text field with no value of its own whose default refers to Field1, so the report would display it
        // computed as "Value1 code"
        await renderReportFields(1, [{...buildTextField(2), name: 'LinkedField', fieldID: 'linkedField', defaultValue: '{field:Field1} code', value: null}]);

        // When the field is inspected
        // Then the input holds the raw default, the same as the editor page, so editing it never saves the computed
        // text over the reference and the field keeps following Field1
        expect(screen.getByLabelText('LinkedField')).toHaveProp('value', '{field:Field1} code');
    });

    it('resets the displayed text when an edit is skipped because it only changed the whitespace', async () => {
        // Given a report with 2 fields that already hold values
        await renderReportFields(2);

        // When the value is retyped with surrounding whitespace and the field is left
        const input = screen.getByLabelText('Field1');
        fireEvent.changeText(input, '  Value1  ');
        fireEvent(input, 'blur');
        await waitForBatchedUpdatesWithAct();

        // Then no update is sent, because the value is unchanged once trimmed
        expect(updateReportField).not.toHaveBeenCalled();

        // Then the field shows the saved value again rather than the whitespace the user typed. The saved value never
        // changed, so nothing else would ever correct the display and the text would silently snap back on remount
        expect(screen.getByLabelText('Field1')).toHaveProp('value', 'Value1');
    });

    it('keeps the fields of a row aligned at the top so an error grows the row downwards', async () => {
        // Given a full row of 3 fields
        await renderReportFields(3);

        // When the row is laid out
        // Then its fields are aligned to the top, so one field growing taller to show a validation error pushes its
        // own content down instead of re-centering the two fields beside it
        expect(screen.getAllByTestId('reportFieldsRow').at(0)).toHaveStyle({alignItems: 'flex-start'});
    });

    it('shows a field violation as soon as the report opens', async () => {
        // Given a required field that is already empty when the report opens, so its violation is true from the start
        await renderReportFields(1, [buildEmptyField()]);

        // When the report is shown, before the user has touched the field
        // Then the error is already visible, like the report field rows before inline editing, so a report with empty
        // required fields tells the user what still needs filling in
        expect(screen.getByText('EmptyField is required')).toBeOnTheScreen();
    });

    it.each([false, true])('shows empty invoice fields without required errors when stored in reportNameValuePairs: %s', async (isStoredInNameValuePairs) => {
        // Given empty invoice fields, including invoices whose saved fields live in name-value pairs
        const invoiceFields = ['Customer Address', 'PO Number'].map((name, index) => ({
            ...buildTextField(index),
            name,
            value: '',
            target: CONST.REPORT_FIELD_TARGETS.INVOICE,
        }));
        const reportNameValuePairs = isStoredInNameValuePairs ? Object.fromEntries(invoiceFields.map((field) => [`expensify_${field.fieldID}`, field])) : undefined;

        // When an unpaid invoice is opened
        await renderReportFields(0, invoiceFields, [], {
            report: {type: CONST.REPORT.TYPE.INVOICE, stateNum: CONST.REPORT.STATE_NUM.SUBMITTED, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED},
            reportNameValuePairs,
        });

        // Then both fields remain visible and empty without the expense-report required errors
        for (const field of invoiceFields) {
            expect(screen.getByLabelText(field.name)).toHaveProp('value', '');
            expect(screen.queryByText(`${field.name} is required`)).not.toBeOnTheScreen();
        }
    });

    it('renders a list field as a collapsed combobox rather than a row that opens a page', async () => {
        // Given a report holding a list field set to Option1
        await renderReportFields(1, [buildListField()]);

        // When the field is inspected before it has been opened
        const listInput = screen.getByLabelText('ListField');

        // Then it exposes itself to assistive tech as a closed combobox showing the current value, which is what a
        // dropdown that opens in place must look like, unlike the old row that announced itself as a link to a page
        expect(listInput).toHaveProp('role', CONST.ROLE.COMBOBOX);
        expect(listInput).toHaveProp('accessibilityState', {expanded: false});
        expect(listInput).toHaveProp('value', 'Option1');

        // Then no option row is mounted yet, because building the option list for every list field on a report full of
        // them would be paid for up front even though most dropdowns are never opened
        expect(screen.queryByText('Option2')).toBeNull();
    });

    it('hides the text cursor on a list field but keeps it on a text field', async () => {
        // Given a report holding both a text field and a list field
        await renderReportFields(1, [buildListField()]);

        // When the two inputs are compared
        // Then the list field hides the cursor, because its value is picked from the dropdown rather than typed, and
        // `disableKeyboard` alone only suppresses the software keyboard and would still leave a cursor blinking in a
        // field the user cannot type into.
        expect(screen.getByLabelText('ListField')).toHaveProp('caretHidden', true);

        // Then the text field is untouched and still shows its cursor.
        expect(screen.getByLabelText('Field1')).not.toHaveProp('caretHidden', true);
    });

    it('renders and selects a list option when disabledOptions is missing', async () => {
        // Given a report field whose payload omits disabled flags
        const {disabledOptions, ...listField} = buildListField();
        await renderReportFields(1, [createMock<OnyxTypes.PolicyReportField>(listField)]);
        expect(screen.getByLabelText('ListField')).toHaveProp('value', 'Option1');

        // When the dropdown is opened and a different value is selected
        fireEvent.press(screen.getByLabelText('ListField'));
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText('Option2'));
        await waitForBatchedUpdatesWithAct();

        // Then the option is saved instead of crashing while building the dropdown
        expect(updateReportField).toHaveBeenCalledWith(
            expect.objectContaining({
                report: expect.objectContaining({reportID}),
                reportField: expect.objectContaining({fieldID: 'listField', value: 'Option2'}),
            }),
        );
    });

    it('opens the option list in place when a list field is pressed', async () => {
        // Given a report holding a list field
        await renderReportFields(1, [buildListField()]);

        // When the field is pressed
        fireEvent.press(screen.getByLabelText('ListField'));
        await waitForBatchedUpdatesWithAct();

        // Then the options appear over the report and the combobox reports itself as expanded, which is what
        // replacing the navigation to the editor page with an in-place dropdown has to produce
        expect(screen.getByLabelText('ListField')).toHaveProp('accessibilityState', {expanded: true});
        expect(screen.getByText('Option2')).toBeOnTheScreen();
    });

    it('keeps the option list open when one tap reaches the list field as both a press and a press out', async () => {
        // Given a report holding a list field
        await renderReportFields(1, [buildListField()]);
        const listField = screen.getByLabelText('ListField');
        const tapEvent = {nativeEvent: {}};

        // When a single tap reaches the field twice with the same event, the way the Android input reports it
        // through both `onPressOut` and `onPress`
        fireEvent(listField, 'pressOut', tapEvent);
        fireEvent.press(listField, tapEvent);
        await waitForBatchedUpdatesWithAct();

        // Then the list stays open. The dropdown trigger toggles, so if the repeated report were not ignored the
        // second call would close the list the first one opened, which is the list auto-closing on Android
        expect(listField).toHaveProp('accessibilityState', {expanded: true});
        expect(screen.getByText('Option2')).toBeOnTheScreen();
    });

    it('keeps the caret in the same place when the option list opens', async () => {
        // Given a closed list field whose caret sits in a container padded on one side only
        await renderReportFields(1, [buildListField()]);

        expect(getRenderedStyles()).toEqual(expect.arrayContaining([expect.objectContaining(caretContainer)]));

        // When the list is opened and the caret flips to point up
        fireEvent.press(screen.getByLabelText('ListField'));
        await waitForBatchedUpdatesWithAct();

        // Then the caret is mirrored on the vertical axis rather than rotated. `rotate(180deg)` would carry the
        // asymmetric padding around with it and slide the caret 11px left the instant the list opens, so the caret
        // would visibly jump sideways every time the user opened a dropdown
        const expandedStyles = getRenderedStyles();
        expect(expandedStyles).toEqual(expect.arrayContaining([expect.objectContaining({...caretContainer, transform: [{scaleY: -1}]})]));
        expect(expandedStyles).not.toEqual(expect.arrayContaining([expect.objectContaining({transform: [{rotate: '180deg'}]})]));
    });

    it('does not pin the label of text and list fields in the raised position', async () => {
        // Given a report holding both a text field and a list field
        await renderReportFields(1, [buildListField()]);

        // When the inputs are inspected
        const raisedLabels: unknown[] = [];
        for (const node of screen.UNSAFE_root.findAll((candidate) => candidate.props.forceActiveLabel === true)) {
            raisedLabels.push(node.props.label);
        }

        // Then neither label is pinned, so an empty field shows its label inside the input like a placeholder and
        // reads as empty instead of looking like a filled field
        expect(raisedLabels).not.toEqual(expect.arrayContaining(['Field1']));
        expect(raisedLabels).not.toEqual(expect.arrayContaining(['ListField']));
    });

    it('does not carry an unsaved edit into the next report', async () => {
        // Given a report whose field holds an edit the user has typed but not saved yet
        const {rerender} = await renderReportFields(1);
        fireEvent.changeText(screen.getByLabelText('Field1'), 'Unsaved edit');
        await waitForBatchedUpdatesWithAct();

        // When the next report arrow swaps in another report on the same workspace without remounting the screen
        const policy = buildPolicy(1);
        const nextReport = {...buildReport(), reportID: 'next_report_report_fields_grid'};
        rerender(
            <ComposeProviders components={[OnyxListItemProvider]}>
                <MoneyRequestViewReportFields
                    report={nextReport}
                    policy={policy}
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the field shows the next report's value, because the edit belonged to the previous report and the
        // field key alone is the same on every report of the workspace
        expect(screen.getByLabelText('Field1')).toHaveProp('value', 'Value1');
    });

    it('sizes the option popover like the Spend dropdowns instead of matching the field width', async () => {
        // Given a report holding a list field, which in the grid can be as narrow as a third of a row
        await renderReportFields(1, [buildListField()]);

        // When its option list is opened
        fireEvent.press(screen.getByLabelText('ListField'));
        await waitForBatchedUpdatesWithAct();

        // Then the popover takes the standard dropdown width rather than the width of the field it is anchored to,
        // because a popover that narrow left the option labels cramped and truncated
        const popover = screen.UNSAFE_getByType(PopoverWithMeasuredContent);
        expect(popover.props.popoverDimensions).toEqual(expect.objectContaining({width: CONST.POPOVER_DROPDOWN_WIDTH}));
    });

    it('shows a delete button only on a field that was deleted from the workspace', async () => {
        // Given a report holding one field that is still on the workspace and one the admin has since deleted. Both
        // are `deletable`, so the button has to be decided by the field being gone from the workspace
        await renderReportFields(1, [], [buildDeletedField()]);

        // When the fields are rendered
        // Then the deleted field still shows its value and carries a delete button, because the editor page with its
        // Delete option is no longer reachable and this is the only way to clear the stale value off the report
        expect(screen.getByLabelText('DeletedField')).toHaveProp('value', 'Old value');
        expect(screen.getByLabelText('workspace.reportFields.delete, DeletedField')).toBeOnTheScreen();

        // And the field that is still on the workspace has no delete button, since removing it would only bring it back
        expect(screen.queryByLabelText('workspace.reportFields.delete, Field1')).not.toBeOnTheScreen();
    });

    it('shows a delete button on a deleted date field even when its copy on the report is not deletable', async () => {
        // Given a report holding a date field the admin has since deleted from the workspace, whose copy on the report
        // is flagged as not deletable
        await renderReportFields(
            1,
            [],
            [{...buildDeletedField(), name: 'DeletedDateField', fieldID: 'deletedDateField', type: CONST.REPORT_FIELD_TYPES.DATE, value: '2026-10-01', deletable: false}],
        );

        // When the fields are rendered
        // Then it still carries a delete button, because the field is gone from the workspace and there is no other
        // way to clear its stale value off the report
        expect(screen.getByLabelText('workspace.reportFields.delete, DeletedDateField')).toBeOnTheScreen();
    });

    it('deletes the field from the report once the delete is confirmed', async () => {
        // Given a report holding a field that was deleted from the workspace
        await renderReportFields(1, [], [buildDeletedField()]);

        // When its delete button is pressed and the confirmation is accepted
        fireEvent.press(screen.getByLabelText('workspace.reportFields.delete, DeletedField'));
        await waitForBatchedUpdatesWithAct();

        // Then the user is asked first, as on the editor page, and the field is removed from this report
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        expect(deleteReportField).toHaveBeenCalledTimes(1);
        expect(deleteReportField).toHaveBeenCalledWith(
            expect.objectContaining({
                report: expect.objectContaining({reportID}),
                reportField: expect.objectContaining({fieldID: 'deletedField'}),
            }),
        );
    });

    it('locks the fields for the submitter once the report is forwarded past the first approver', async () => {
        // Given a submitter who is not a workspace admin, on a workspace where they submit to a first approver who
        // forwards to a second one. Admins can always edit, so the submitter has to be a plain member for the lock to show
        const submitterLogin = 'test@user.com';
        const firstApproverAccountID = 2;
        const firstApproverLogin = 'approver1@test.com';
        const secondApproverAccountID = 3;
        const secondApproverLogin = 'approver2@test.com';
        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [accountID]: {accountID, login: submitterLogin},
                [firstApproverAccountID]: {accountID: firstApproverAccountID, login: firstApproverLogin},
                [secondApproverAccountID]: {accountID: secondApproverAccountID, login: secondApproverLogin},
            });
        });
        const policyOverrides: Partial<OnyxTypes.Policy> = {
            role: CONST.POLICY.ROLE.USER,
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            approver: firstApproverLogin,
            employeeList: {
                [submitterLogin]: {email: submitterLogin, role: CONST.POLICY.ROLE.USER, submitsTo: firstApproverLogin},
                [firstApproverLogin]: {email: firstApproverLogin, role: CONST.POLICY.ROLE.USER, submitsTo: firstApproverLogin, forwardsTo: secondApproverLogin},
                [secondApproverLogin]: {email: secondApproverLogin, role: CONST.POLICY.ROLE.USER, submitsTo: firstApproverLogin},
            },
        };
        const submittedReport: Partial<OnyxTypes.Report> = {
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            managerID: firstApproverAccountID,
        };

        // When the submitted report is still waiting on the first approver
        const {rerender} = await renderReportFields(1, [], [], {policy: policyOverrides, report: submittedReport});

        // Then the submitter can still edit the field, because the report has not left the first approval level
        expect(screen.getByLabelText('Field1')).not.toHaveProp('readOnly', true);

        // When the first approver forwards the report, which moves the manager to the second approver
        const policy = {...buildPolicy(1), ...policyOverrides};
        const forwardedReport = {...buildReport(), ...submittedReport, managerID: secondApproverAccountID};
        rerender(
            <ComposeProviders components={[OnyxListItemProvider]}>
                <MoneyRequestViewReportFields
                    report={forwardedReport}
                    policy={policy}
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the field is locked for the submitter, because the manager's login no longer matches the approver the
        // report was submitted to, so a later approver is already reviewing the values
        expect(screen.getByLabelText('Field1')).toHaveProp('readOnly', true);
    });

    it('keeps the field when the delete is cancelled', async () => {
        // Given a report holding a field that was deleted from the workspace
        await renderReportFields(1, [], [buildDeletedField()]);

        // When its delete button is pressed but the confirmation is dismissed
        mockShowConfirmModal.mockImplementationOnce(() => Promise.resolve({action: 'CLOSE'}));
        fireEvent.press(screen.getByLabelText('workspace.reportFields.delete, DeletedField'));
        await waitForBatchedUpdatesWithAct();

        // Then nothing is deleted, so a stray tap on the button cannot wipe the value
        expect(deleteReportField).not.toHaveBeenCalled();
    });
});
