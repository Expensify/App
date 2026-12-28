import {render} from '@testing-library/react-native';

import TextBase from '@components/Rule/TextBase';

import {updateGeneralSettings} from '@libs/actions/Policy/Policy';
import {saveSearch} from '@libs/actions/Search';
import {hasCircularReferences} from '@libs/Formula';

import EditReportFieldText from '@pages/EditReportFieldText';
import SavedSearchRenamePage from '@pages/Search/SavedSearchRenamePage';
import EditBankAccountNicknamePage from '@pages/settings/Wallet/EditBankAccountNicknamePage';
import CategoryForm from '@pages/workspace/categories/CategoryForm';
import type {WithPolicyProps} from '@pages/workspace/withPolicy';
import WorkspaceNamePage from '@pages/workspace/WorkspaceNamePage';

import {updateBankAccountName} from '@userActions/BankAccounts';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import BANK_ACCOUNT_NICKNAME_INPUT_IDS from '@src/types/form/EditBankAccountNicknameForm';
import EXPENSE_RULE_INPUT_IDS from '@src/types/form/ExpenseRuleForm';
import SEARCH_RENAME_INPUT_IDS from '@src/types/form/SearchSavedSearchRenameForm';
import CATEGORY_INPUT_IDS from '@src/types/form/WorkspaceCategoryForm';

import type {ComponentType, ReactNode} from 'react';

import React from 'react';
import {View} from 'react-native';

import createMock from '../utils/createMock';

type FormValues = Record<string, string>;
type FormProps = {
    children: ReactNode;
    onSubmit: (values: FormValues) => void;
    validate: (values: FormValues) => Record<string, string>;
    submitFlexEnabled?: boolean;
};
type InputProps = {
    autoGrowHeight?: boolean;
    autoGrowSingleLine?: boolean;
    maxAutoGrowHeight?: number;
};
type AutoGrowProps = {
    children: (maxAutoGrowHeight: number) => ReactNode;
};

const MockView = View;
const mockOnyxValue = jest.fn<unknown, []>();
const mockForm = jest.fn<void, [FormProps]>();
const mockInput = jest.fn<void, [InputProps]>();
const mockAutoGrow = jest.fn<void, [AutoGrowProps]>();

jest.mock('@components/AutoGrowHeightInputContainer', () => ({
    __esModule: true,
    default: (props: AutoGrowProps) => {
        const MockReact = jest.requireActual<typeof React>('react');
        mockAutoGrow(props);
        return MockReact.createElement(MockView, null, props.children(396));
    },
}));
jest.mock('@components/Form/FormProvider', () => ({
    __esModule: true,
    default: (props: FormProps) => {
        const MockReact = jest.requireActual<typeof React>('react');
        mockForm(props);
        return MockReact.createElement(MockReact.Fragment, null, props.children);
    },
}));
jest.mock('@components/Form/InputWrapper', () => ({
    __esModule: true,
    default: (props: InputProps) => {
        mockInput(props);
        return null;
    },
}));
jest.mock('@components/TextInput', () => () => null);
jest.mock('@components/HeaderWithBackButton', () => () => null);
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => () => null);
jest.mock('@components/Text', () => () => null);
jest.mock('@pages/ErrorPage/NotFoundPage', () => () => null);
jest.mock('@userActions/BankAccounts', () => ({updateBankAccountName: jest.fn()}));
jest.mock('@components/ScreenWrapper', () => ({
    __esModule: true,
    default: ({children}: {children: ReactNode}) => children,
}));
jest.mock('@pages/workspace/AccessOrNotFoundWrapper', () => ({
    __esModule: true,
    default: ({children}: {children: ReactNode}) => children,
}));
jest.mock('@pages/workspace/withPolicy', () => ({__esModule: true, default: (component: ComponentType) => component}));
jest.mock('@hooks/useAutoFocusInput', () => () => ({inputCallbackRef: jest.fn()}));
jest.mock('@hooks/useOnyx', () => () => [mockOnyxValue()]);
jest.mock('@components/BlockingViews/FullPageNotFoundView', () => ({
    __esModule: true,
    default: ({children, shouldShow}: {children: ReactNode; shouldShow: boolean}) => (shouldShow ? null : children),
}));
jest.mock('@hooks/useReviewWorkspaceSettingsTaskCompletion', () => () => () => undefined);
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useThemeStyles', () => () => ({flex1: {}, flexGrow1: {}, ph5: {}, mb4: {}, mb5: {}}));
jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {goBack: jest.fn(), setNavigationActionToMicrotaskQueue: jest.fn(), dismissModal: jest.fn(), isNavigationReady: jest.fn(() => Promise.resolve()), navigate: jest.fn()},
}));
jest.mock('@libs/actions/Policy/Policy', () => ({updateGeneralSettings: jest.fn()}));
jest.mock('@libs/actions/Search', () => ({saveSearch: jest.fn()}));
jest.mock('@libs/SearchQueryUtils', () => ({buildSearchQueryJSON: jest.fn(() => ({type: 'expense'}))}));
jest.mock('@libs/Formula', () => ({hasCircularReferences: jest.fn(() => false)}));

function getForm() {
    const form = mockForm.mock.calls.at(-1)?.[0];
    if (!form) {
        throw new Error('Expected the editor form to render');
    }
    return form;
}

describe('Single-editor RHP form boundaries', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockOnyxValue.mockReturnValue(undefined);
    });

    it('saves a wrapping workspace name as one line without changing other settings', () => {
        // Given a workspace with an existing name and currency.
        const props = createMock<WithPolicyProps>({policy: {id: '1', name: 'Old name', outputCurrency: 'USD'}});
        render(<WorkspaceNamePage {...props} />);

        // When the user saves a name containing two kinds of line breaks.
        const values = {name: 'Design\r\nTeam\nEast'};
        expect(getForm().validate(values)).toEqual({});
        getForm().onSubmit(values);

        // Then only the saved name changes and the editor retains the original input.
        expect(updateGeneralSettings).toHaveBeenCalledWith(props.policy, 'Design Team East', 'USD', undefined);
        expect(values.name).toBe('Design\r\nTeam\nEast');
        expect(mockInput.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({autoGrowSingleLine: true, maxAutoGrowHeight: 396}));
        expect(getForm().submitFlexEnabled).toBe(false);
    });

    it('renames the existing saved search by ID with a normalized growing input', async () => {
        // Given a saved search with an existing query.
        mockOnyxValue.mockReturnValue({name: 'Old search', query: 'type:expense'});
        const props = createMock<React.ComponentProps<typeof SavedSearchRenamePage>>({route: {params: {id: 'saved-search-1'}}});
        render(<SavedSearchRenamePage {...props} />);

        // When the user validates and saves a name with a line break.
        const values = {[SEARCH_RENAME_INPUT_IDS.NAME]: 'Travel\r\nExpenses'};
        expect(getForm().validate(values)).toEqual({});
        getForm().onSubmit(values);
        await Promise.resolve();

        // Then the same search gets a single-line name and keeps its query.
        expect(saveSearch).toHaveBeenCalledWith({id: 'saved-search-1', queryJSON: {type: 'expense'}, newName: 'Travel Expenses'});
        expect(values[SEARCH_RENAME_INPUT_IDS.NAME]).toBe('Travel\r\nExpenses');
        expect(mockInput.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({autoGrowSingleLine: true, maxAutoGrowHeight: 396}));
    });

    it('does not render a growing rename input when the saved search is missing', () => {
        // Given a route to a search that no longer exists.
        const props = createMock<React.ComponentProps<typeof SavedSearchRenamePage>>({route: {params: {id: 'missing'}}});
        // When the rename page opens.
        render(<SavedSearchRenamePage {...props} />);

        // Then it shows no editor and saves nothing.
        expect(mockAutoGrow).not.toHaveBeenCalled();
        expect(saveSearch).not.toHaveBeenCalled();
    });

    it('retains normalized report-field validation and saving when the editor grows', () => {
        // Given an editable report title with a reference to another field.
        const onSubmit = jest.fn();
        render(
            <EditReportFieldText
                fieldKey="title"
                fieldName="Title"
                fieldValue="Old title"
                isRequired
                onSubmit={onSubmit}
            />,
        );

        // When the reference contains a pasted line break.
        getForm().validate({title: '{field:Client\nName}'});
        getForm().onSubmit({title: '{field:Client\nName}'});

        // Then validation and submission both use the normalized reference.
        expect(hasCircularReferences).toHaveBeenCalledWith('{field:Client Name}', 'Title', undefined);
        expect(onSubmit).toHaveBeenCalledWith({title: '{field:Client Name}'});
        expect(mockInput.mock.calls.at(-1)?.[0]?.maxAutoGrowHeight).toBe(396);
    });

    it('keeps a disabled formula field outside the growing editor', () => {
        // Given a disabled formula field.
        // When the form renders the existing formula.
        render(
            <EditReportFieldText
                fieldKey="formula"
                fieldName="Formula"
                fieldValue="{report:total}"
                isRequired={false}
                onSubmit={jest.fn()}
                disabled
            />,
        );

        // Then the field receives no growing container or height limit.
        expect(mockAutoGrow).not.toHaveBeenCalled();
        expect(mockInput.mock.calls.at(-1)?.[0]?.maxAutoGrowHeight).toBeUndefined();
    });

    it('validates the same normalized rule value that is saved', () => {
        // Given a rule that renames a merchant and assigns a category.
        const onSubmit = jest.fn();
        render(
            <TextBase
                fieldID={EXPENSE_RULE_INPUT_IDS.RENAME_MERCHANT}
                formID={ONYXKEYS.FORMS.EXPENSE_RULE_FORM}
                title="Merchant"
                label="Merchant"
                characterLimit={3}
                onSubmit={onSubmit}
                isRequired
            />,
        );

        // When the merchant name spans two lines.
        const values = {[EXPENSE_RULE_INPUT_IDS.RENAME_MERCHANT]: 'A\r\nB', [EXPENSE_RULE_INPUT_IDS.CATEGORY]: 'Travel'};
        expect(getForm().validate(values)).toEqual({});
        getForm().onSubmit(values);

        // Then the saved name fits one line and the category is unchanged.
        expect(onSubmit).toHaveBeenCalledWith({[EXPENSE_RULE_INPUT_IDS.RENAME_MERCHANT]: 'A B', [EXPENSE_RULE_INPUT_IDS.CATEGORY]: 'Travel'});
        expect(mockInput.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({autoGrowSingleLine: true, maxAutoGrowHeight: 396}));
    });

    it('preserves line breaks in a rule description', () => {
        // Given a rule with a multiline description.
        const onSubmit = jest.fn();
        render(
            <TextBase
                fieldID={EXPENSE_RULE_INPUT_IDS.DESCRIPTION}
                formID={ONYXKEYS.FORMS.EXPENSE_RULE_FORM}
                title="Description"
                label="Description"
                onSubmit={onSubmit}
                isMarkdownEnabled
            />,
        );

        // When the user submits two lines of text.
        const values = {[EXPENSE_RULE_INPUT_IDS.DESCRIPTION]: 'First line\nSecond line'};
        getForm().onSubmit(values);

        // Then the description keeps both lines in the growing editor.
        expect(onSubmit).toHaveBeenCalledWith(values);
        expect(mockInput.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({autoGrowHeight: true, autoGrowSingleLine: false, maxAutoGrowHeight: 396}));
    });

    it('validates and saves a wrapping category name as one line', () => {
        // Given the category name form, which grows to fill the panel.
        const onSubmit = jest.fn();
        const validateEdit = jest.fn(() => ({}));
        render(
            <CategoryForm
                policyCategories={{}}
                onSubmit={onSubmit}
                validateEdit={validateEdit}
            />,
        );

        // When a name with pasted line breaks is validated and saved.
        const values = {[CATEGORY_INPUT_IDS.CATEGORY_NAME]: 'Office\r\nSupplies'};
        getForm().validate(values);
        getForm().onSubmit(values);

        // Then both see the one-line name that is stored, and the input wraps into the measured height.
        expect(validateEdit).toHaveBeenCalledWith({[CATEGORY_INPUT_IDS.CATEGORY_NAME]: 'Office Supplies'});
        expect(onSubmit).toHaveBeenCalledWith({[CATEGORY_INPUT_IDS.CATEGORY_NAME]: 'Office Supplies'});
        expect(mockInput.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({autoGrowSingleLine: true, maxAutoGrowHeight: 396}));
        expect(getForm().submitFlexEnabled).toBe(false);
    });

    it('validates and saves a wrapping bank account nickname as one line', () => {
        // Given an open bank account whose nickname is edited in a growing input.
        const bankAccountID = 1;
        mockOnyxValue.mockReturnValue({[bankAccountID]: {title: 'Old nickname', accountData: {state: CONST.BANK_ACCOUNT.STATE.OPEN}}});
        const props = createMock<React.ComponentProps<typeof EditBankAccountNicknamePage>>({route: {params: {bankAccountID: String(bankAccountID)}}});
        render(<EditBankAccountNicknamePage {...props} />);

        // When a nickname with pasted line breaks is validated and saved.
        const values = {[BANK_ACCOUNT_NICKNAME_INPUT_IDS.NICKNAME]: 'Joint\nChecking'};
        expect(getForm().validate(values)).toEqual({});
        getForm().onSubmit(values);

        // Then the one-line nickname is saved, and the input wraps into the measured height.
        expect(updateBankAccountName).toHaveBeenCalledWith(bankAccountID, 'Joint Checking', 'Old nickname');
        expect(mockInput.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({autoGrowSingleLine: true, maxAutoGrowHeight: 396}));
    });
});
