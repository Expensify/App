import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {updatePolicyTaxValue} from '@libs/actions/TaxRate';
import Navigation from '@libs/Navigation/Navigation';
import Visibility from '@libs/Visibility';

import ValuePage from '@pages/workspace/taxes/ValuePage';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import type * as NativeNavigation from '@react-navigation/native';

import React from 'react';
import {AccessibilityInfo} from 'react-native';
import Onyx from 'react-native-onyx';

import currencyList from '../unit/currencyList.json';
import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = 'policy1';
const TAX_ID = 'id_TAX_1';

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof NativeNavigation>('@react-navigation/native'),
    useIsFocused: jest.fn(() => true),
    // The focus effect only schedules autofocus, which is not under test here.
    useFocusEffect: jest.fn(),
    useNavigation: jest.fn(() => ({
        navigate: jest.fn(),
        addListener: jest.fn(() => jest.fn()),
    })),
    useRoute: jest.fn(() => ({key: '', name: '', params: {}})),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
}));

jest.mock('@libs/actions/TaxRate', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/TaxRate'),
    updatePolicyTaxValue: jest.fn(),
}));

// The real wrappers inject the policy and check access. The test injects the policy directly.
jest.mock('@pages/workspace/withPolicyAndFullscreenLoading', () => (component: unknown) => component);
jest.mock(
    '@pages/workspace/AccessOrNotFoundWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@components/HeaderWithBackButton', () => jest.fn(() => null));
jest.mock('@pages/ErrorPage/NotFoundPage', () => jest.fn(() => null));
jest.mock('@hooks/useReviewWorkspaceSettingsTaskCompletion', () => jest.fn(() => () => undefined));
jest.mock('@hooks/useSafeAreaInsets', () => ({
    __esModule: true,
    default: () => ({top: 0, right: 0, bottom: 0, left: 0}),
}));

type PageProps = {policy: Policy; route: {params: {policyID: string; taxID: string}}};

// The mocked HOC renders the inner component, so re-type the export to its props.
// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- re-typing the mocked HOC export to its inner component props
const Page = ValuePage as unknown as React.ComponentType<PageProps>;

// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- only the tax rate fields read by the page are provided
const policy = {
    id: POLICY_ID,
    taxRates: {taxes: {[TAX_ID]: {name: 'Tax', value: '10%', code: 'TAX_1'}}},
} as unknown as Policy;

function renderPageElement(pagePolicy: Policy) {
    return (
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider]}>
            <Page
                policy={pagePolicy}
                route={{params: {policyID: POLICY_ID, taxID: TAX_ID}}}
            />
        </ComposeProviders>
    );
}

function renderPage() {
    return render(renderPageElement(policy));
}

describe('Workspace tax ValuePage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.set(ONYXKEYS.CURRENCY_LIST, currencyList);
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('shows the current tax value without the percent sign and the percent as a separate suffix', async () => {
        // Given a tax rate of 10%
        // When the page renders
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the input holds only the number, and the percent sign is rendered next to it
        expect(screen.getByDisplayValue('10')).toBeOnTheScreen();
        expect(screen.getByText('%')).toBeOnTheScreen();
    });

    it('shows the required error and does not update the tax when the value is cleared', async () => {
        // Given the page showing the current tax value
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the user clears the value and presses Save
        fireEvent.changeText(screen.getByDisplayValue('10'), '');
        fireEvent.press(screen.getByText(translateLocal('workspace.editor.save')));

        // Then the required error is shown and nothing is saved
        expect(await screen.findByText(translateLocal('common.error.fieldRequired'))).toBeOnTheScreen();
        expect(updatePolicyTaxValue).not.toHaveBeenCalled();
        expect(Navigation.goBack).not.toHaveBeenCalled();
    });

    it('announces the error again when Save is pressed again with the same invalid value', async () => {
        // Given the page showing the current tax value, with the screen reader announcements observed
        const announceSpy = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
        renderPage();
        await waitForBatchedUpdatesWithAct();
        const requiredError = translateLocal('common.error.fieldRequired');

        // When the user clears the value and presses Save
        fireEvent.changeText(screen.getByDisplayValue('10'), '');
        fireEvent.press(screen.getByText(translateLocal('workspace.editor.save')));
        await screen.findByText(requiredError);
        await waitFor(() => expect(announceSpy).toHaveBeenCalledWith(requiredError));

        // Then the new error is announced once, by the error message itself and not again by the page
        expect(announceSpy.mock.calls.filter(([message]) => message === requiredError)).toHaveLength(1);

        // When the user presses Save again without editing, so the visible error text does not change
        fireEvent.press(screen.getByText(translateLocal('workspace.editor.save')));

        // Then the error is announced again, so screen reader users learn the Save was rejected
        await waitFor(() => expect(announceSpy.mock.calls.filter(([message]) => message === requiredError)).toHaveLength(2));
        expect(updatePolicyTaxValue).not.toHaveBeenCalled();
        announceSpy.mockRestore();
    });

    it('shows the range error for a value above 100 and clears it once the user edits the value', async () => {
        // Given the page showing the current tax value
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the user enters 150 and presses Save
        fireEvent.changeText(screen.getByDisplayValue('10'), '150');
        fireEvent.press(screen.getByText(translateLocal('workspace.editor.save')));

        // Then the range error is shown and nothing is saved
        expect(await screen.findByText(translateLocal('workspace.taxes.error.valuePercentageRange'))).toBeOnTheScreen();
        expect(updatePolicyTaxValue).not.toHaveBeenCalled();

        // When the user edits the value to another invalid value after touching the field
        fireEvent.changeText(screen.getByDisplayValue('150'), '200');

        // Then the range error stays visible live without requiring another Save press
        expect(screen.getByText(translateLocal('workspace.taxes.error.valuePercentageRange'))).toBeOnTheScreen();

        // When the user edits the value to a valid percentage
        fireEvent.changeText(screen.getByDisplayValue('200'), '15');

        // Then the error is cleared
        expect(screen.queryByText(translateLocal('workspace.taxes.error.valuePercentageRange'))).toBeNull();
    });

    it('validates on blur and live on subsequent edits after the input is touched', async () => {
        // Given the page showing the current tax value
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the user clears the value and blurs the input without pressing Save
        const input = screen.getByDisplayValue('10');
        fireEvent.changeText(input, '');
        fireEvent(input, 'blur');

        // Then the required error is shown immediately on blur
        expect(await screen.findByText(translateLocal('common.error.fieldRequired'))).toBeOnTheScreen();

        // When the user types an out-of-range value while the input is already touched
        fireEvent.changeText(screen.getByDisplayValue(''), '150');

        // Then the error updates live to the range error
        expect(screen.getByText(translateLocal('workspace.taxes.error.valuePercentageRange'))).toBeOnTheScreen();
    });

    it('does not show an error while typing before the input is touched', async () => {
        // Given the page showing the current tax value
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the user types an out-of-range value without blurring or pressing Save
        fireEvent.changeText(screen.getByDisplayValue('10'), '150');

        // Then no error is shown yet, so the user is not interrupted mid-edit
        expect(screen.queryByText(translateLocal('workspace.taxes.error.valuePercentageRange'))).toBeNull();
    });

    it('does not show an error while typing after pressing the input', async () => {
        // Given the page showing the current tax value
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the user presses the input and types an out-of-range value without blurring or pressing Save
        const input = screen.getByDisplayValue('10');
        fireEvent.press(input);
        fireEvent.changeText(input, '150');

        // Then no error is shown yet, since pressing the input does not finish the edit
        expect(screen.queryByText(translateLocal('workspace.taxes.error.valuePercentageRange'))).toBeNull();
    });

    it('does not validate on blur when the window loses focus', async () => {
        // Given the page showing the current tax value, cleared by the user
        renderPage();
        await waitForBatchedUpdatesWithAct();
        const input = screen.getByDisplayValue('10');
        fireEvent.changeText(input, '');

        // When the input blurs because the user switched to another browser tab
        jest.spyOn(Visibility, 'hasFocus').mockReturnValueOnce(false);
        fireEvent(input, 'blur');

        // Then no error is shown, since leaving the tab is not the user finishing the edit
        expect(screen.queryByText(translateLocal('common.error.fieldRequired'))).toBeNull();

        // When the user keeps typing an out-of-range value
        fireEvent.changeText(screen.getByDisplayValue(''), '150');

        // Then the input is still untouched, so no live error appears
        expect(screen.queryByText(translateLocal('workspace.taxes.error.valuePercentageRange'))).toBeNull();
    });

    it('updates the tax with the entered value and goes back when the value is valid', async () => {
        // Given the page showing the current tax value
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the user enters a new valid value and presses Save
        fireEvent.changeText(screen.getByDisplayValue('10'), '12.5');
        fireEvent.press(screen.getByText(translateLocal('workspace.editor.save')));
        await waitForBatchedUpdatesWithAct();

        // Then the tax is updated with the numeric value, and the page navigates back
        expect(updatePolicyTaxValue).toHaveBeenCalledWith(POLICY_ID, TAX_ID, 12.5, policy.taxRates?.taxes[TAX_ID], undefined);
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
    });

    it('goes back without an error when the tax rate loads after the first render and the value is unchanged', async () => {
        // Given the page first rendered before the tax rate is in the policy, so it shows NotFoundPage
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- only the tax rate fields read by the page are provided
        const policyWithoutTax = {id: POLICY_ID, taxRates: {taxes: {}}} as unknown as Policy;
        const {rerender} = render(renderPageElement(policyWithoutTax));
        await waitForBatchedUpdatesWithAct();

        // When the tax rate arrives and the user presses Save without changing the loaded value
        rerender(renderPageElement(policy));
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByDisplayValue('10')).toBeOnTheScreen();
        fireEvent.press(screen.getByText(translateLocal('workspace.editor.save')));
        await waitForBatchedUpdatesWithAct();

        // Then the loaded value is treated as unchanged, so no required error appears
        expect(screen.queryByText(translateLocal('common.error.fieldRequired'))).toBeNull();
        expect(updatePolicyTaxValue).not.toHaveBeenCalled();
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
    });

    it('shows the new tax value when the rate changes after mount and the user has not typed', async () => {
        // Given the page showing the current tax value of 10%
        const {rerender} = render(renderPageElement(policy));
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByDisplayValue('10')).toBeOnTheScreen();

        // When the rate changes to 12% in Onyx, e.g. edited by another admin or rolled back after a failed save
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- only the tax rate fields read by the page are provided
        const updatedPolicy = {...policy, taxRates: {taxes: {[TAX_ID]: {name: 'Tax', value: '12%', code: 'TAX_1'}}}} as unknown as Policy;
        rerender(renderPageElement(updatedPolicy));
        await waitForBatchedUpdatesWithAct();

        // Then the editor shows the new value, matching what Save compares against
        expect(screen.getByDisplayValue('12')).toBeOnTheScreen();

        // When the user presses Save without typing
        fireEvent.press(screen.getByText(translateLocal('workspace.editor.save')));

        // Then nothing is saved, since the shown value is the stored one
        expect(updatePolicyTaxValue).not.toHaveBeenCalled();
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
    });

    it('keeps the typed value when the rate changes after mount', async () => {
        // Given the user typed 15 over the current tax value of 10%
        const {rerender} = render(renderPageElement(policy));
        await waitForBatchedUpdatesWithAct();
        fireEvent.changeText(screen.getByDisplayValue('10'), '15');

        // When the rate changes to 12% in Onyx while editing
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- only the tax rate fields read by the page are provided
        const updatedPolicy = {...policy, taxRates: {taxes: {[TAX_ID]: {name: 'Tax', value: '12%', code: 'TAX_1'}}}} as unknown as Policy;
        rerender(renderPageElement(updatedPolicy));
        await waitForBatchedUpdatesWithAct();

        // Then the user's input is not overwritten
        expect(screen.getByDisplayValue('15')).toBeOnTheScreen();
    });

    it('goes back without updating the tax when the value is unchanged', async () => {
        // Given the page showing the current tax value
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the user presses Save without changing the value
        fireEvent.press(screen.getByText(translateLocal('workspace.editor.save')));

        // Then no request is made, and the page navigates back
        expect(updatePolicyTaxValue).not.toHaveBeenCalled();
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
    });
});
