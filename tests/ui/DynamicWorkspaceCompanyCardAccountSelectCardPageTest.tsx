import {act, render} from '@testing-library/react-native';

import {useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import DelegateNoAccessWrapper from '@components/DelegateNoAccessWrapper';
import SelectionScreen from '@components/SelectionScreen';

import useCardsList from '@hooks/useCardsList';

import {setCompanyCardExportAccount} from '@libs/actions/CompanyCards';
import {isExpensifyCard} from '@libs/CardUtils';

import Navigation from '@navigation/Navigation';

import DynamicWorkspaceCompanyCardAccountSelectCardPage from '@pages/workspace/companyCards/DynamicWorkspaceCompanyCardAccountSelectCardPage';
import {getExportMenuItem} from '@pages/workspace/companyCards/utils';

import CONST from '@src/CONST';

import type * as ReactNavigation from '@react-navigation/native';

import React from 'react';

import createMock from '../utils/createMock';

const CARD_ID = '07';

/** Build `count` export-account options; the option at `selectedIndex` is the saved one. */
function buildExportData(count: number, selectedIndex: number) {
    return Array.from({length: count}, (_, index) => {
        const value = `acct${String(index + 1).padStart(2, '0')}`;
        return {value, keyForList: value, text: value, isSelected: index === selectedIndex};
    });
}

jest.mock('@react-navigation/native', () => {
    const actualNavigation: typeof ReactNavigation = jest.requireActual('@react-navigation/native');
    return {
        ...actualNavigation,
        // No-op focus effect: useInitialSelection still freezes via its useState seed, which is what we assert on.
        useFocusEffect: jest.fn(),
    };
});

jest.mock('@components/SelectionScreen', () => jest.fn(() => null));
jest.mock('@components/DelegateNoAccessModalProvider', () => ({
    useDelegateNoAccessState: jest.fn(() => ({isActingAsDelegate: false, isDelegateAccessRestricted: false})),
}));
jest.mock('@components/DelegateNoAccessWrapper', () => jest.fn(() => null));
jest.mock('@components/ScreenWrapper', () => jest.fn(({children}: {children: React.ReactNode}) => children));
jest.mock('@components/BlockingViews/BlockingView', () => jest.fn(() => null));
jest.mock(
    '@pages/workspace/AccessOrNotFoundWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@pages/workspace/companyCards/utils', () => ({getExportMenuItem: jest.fn()}));
jest.mock('@libs/actions/CompanyCards', () => ({setCompanyCardExportAccount: jest.fn()}));
jest.mock('@pages/workspace/accounting/utils', () => ({getCurrentAccountingIntegrationName: jest.fn(() => '')}));

jest.mock('@hooks/useCardsList', () => jest.fn(() => [Object.fromEntries([['07', {}]])]));
jest.mock('@hooks/useCardFeeds', () => jest.fn(() => [undefined]));
jest.mock('@hooks/usePolicy', () => jest.fn(() => ({})));
jest.mock('@hooks/useWorkspaceAccountID', () => jest.fn(() => 1));
jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => 'workspaces/policy1/company-cards/company-card-details/feed/07'));
jest.mock('@hooks/useEnvironment', () => jest.fn(() => ({environmentURL: ''})));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyIllustrations: jest.fn(() => ({Telescope: undefined}))}));
jest.mock('@libs/CardUtils', () => ({
    getCompanyCardFeed: jest.fn(() => 'feed'),
    getDomainOrWorkspaceAccountID: jest.fn(() => 1),
    isExpensifyCard: jest.fn(() => false),
}));
jest.mock('@libs/PolicyUtils', () => ({getConnectedIntegration: jest.fn(() => 'quickbooksOnline')}));
jest.mock('@navigation/Navigation', () => ({getActiveRoute: jest.fn(() => ''), goBack: jest.fn()}));
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: (key: string) => key,
    })),
);

type MockSelectorItem = {value: string; keyForList: string; isSelected?: boolean};

type MockSelectionScreenProps = {
    data: MockSelectorItem[];
    initiallyFocusedOptionKey?: string;
    shouldUpdateFocusedIndex?: boolean;
    onSelectRow: (row: MockSelectorItem) => void;
    onBackButtonPress?: () => void;
    confirmButtonOptions?: {isDisabled?: boolean; onConfirm?: () => void};
    textInputOptions?: {onChangeText?: (value: string) => void};
    featureName?: string;
    policyFeature?: string;
};

function pageElement() {
    return (
        <DynamicWorkspaceCompanyCardAccountSelectCardPage
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- only route.params is read in this page
            route={{params: {policyID: 'policy1', feed: 'feed', cardID: '07'}} as never}
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- navigation object is unused in this test
            navigation={{} as never}
        />
    );
}

describe('DynamicWorkspaceCompanyCardAccountSelectCardPage', () => {
    const mockedGetExportMenuItem = jest.mocked(getExportMenuItem);
    const mockedSelectionScreen = jest.mocked(SelectionScreen);
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- narrows the props captured from the mocked SelectionScreen in this test
    const getScreenProps = () => mockedSelectionScreen.mock.lastCall?.[0] as MockSelectionScreenProps | undefined;

    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(useCardsList).mockReturnValue(createMock<ReturnType<typeof useCardsList>>([{[CARD_ID]: {fundID: '44'}}]));
        jest.mocked(isExpensifyCard).mockReturnValue(false);
        mockedGetExportMenuItem.mockReturnValue(
            createMock<NonNullable<ReturnType<typeof getExportMenuItem>>>({
                exportType: CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_RILLET_EXPORT_ACCOUNT,
                data: [
                    {keyForList: 'old', value: 'old', text: 'Saved account', isSelected: true},
                    {keyForList: 'new', value: 'new', text: 'New account'},
                ],
            }),
        );
    });

    function currentProps() {
        const props = getScreenProps();
        if (!props) {
            throw new Error('Expected selection props');
        }
        return props;
    }
    function selectKey(key: string) {
        const row = currentProps().data.find((option) => option.keyForList === key);
        if (!row) {
            throw new Error('Expected option');
        }
        act(() => currentProps().onSelectRow(row));
    }
    function save() {
        act(() => currentProps().confirmButtonOptions?.onConfirm?.());
    }

    it('stages successive choices and commits the latest once only on Save', () => {
        // Given: the original account is selected.
        render(pageElement());
        expect(currentProps().confirmButtonOptions?.isDisabled).toBe(true);
        // When: choices change, return to the saved choice, then change again before Save.
        selectKey('new');
        expect(setCompanyCardExportAccount).not.toHaveBeenCalled();
        expect(Navigation.goBack).not.toHaveBeenCalled();
        selectKey('old');
        expect(currentProps().confirmButtonOptions?.isDisabled).toBe(true);
        selectKey('new');
        save();
        save();
        // Then: the existing action receives all six arguments exactly once.
        expect(setCompanyCardExportAccount).toHaveBeenCalledTimes(1);
        expect(setCompanyCardExportAccount).toHaveBeenCalledWith('policy1', 44, '07', CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_RILLET_EXPORT_ACCOUNT, 'new', 'feed');
        expect(Navigation.goBack).toHaveBeenCalledWith('workspaces/policy1/company-cards/company-card-details/feed/07');
    });

    it('discards the draft on Back and preserves the saved selection on reopen', () => {
        // Given: an account change has not been saved.
        const page = render(pageElement());
        selectKey('new');
        // When: Back dismisses the picker and it is reopened.
        act(() => currentProps().onBackButtonPress?.());
        page.unmount();
        render(pageElement());
        // Then: the original account remains selected without a write.
        expect(setCompanyCardExportAccount).not.toHaveBeenCalled();
        expect(currentProps().data.find((row) => row.isSelected)?.keyForList).toBe('old');
        expect(currentProps().confirmButtonOptions?.isDisabled).toBe(true);
    });

    it.each(['workspace.moreFeatures.companyCards.defaultCard', 'workspace.accounting.defaultVendor', 'workspace.accounting.defaultAccount'])(
        'preserves translated default value %s',
        (label) => {
            // Given: a flat-list integration whose default label is also its raw row value.
            mockedGetExportMenuItem.mockReturnValue(
                createMock<NonNullable<ReturnType<typeof getExportMenuItem>>>({
                    exportType: CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_QUICKBOOKS_ONLINE_EXPORT_ACCOUNT,
                    data: [
                        {keyForList: label, value: label, text: label},
                        {keyForList: 'old', value: 'old', text: 'Saved', isSelected: true},
                    ],
                }),
            );
            render(pageElement());
            // When: the translated default is confirmed.
            selectKey(label);
            save();
            // Then: only the existing translation-to-default transformation is applied.
            expect(setCompanyCardExportAccount).toHaveBeenCalledWith(
                'policy1',
                44,
                '07',
                CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_QUICKBOOKS_ONLINE_EXPORT_ACCOUNT,
                CONST.COMPANY_CARDS.DEFAULT_EXPORT_TYPE,
                'feed',
            );
        },
    );

    it.each([
        CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_RILLET_EXPORT_ACCOUNT,
        CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_DUALENTRY_EXPORT_ACCOUNT,
        CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_CAMPFIRE_EXPORT_ACCOUNT,
        CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_DIGITS_EXPORT_ACCOUNT,
        CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_ZOHO_BOOKS_EXPORT_ACCOUNT,
        CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_BUSINESS_CENTRAL_EXPORT_ACCOUNT,
    ])('allows explicitly clearing an override equal to the program default: %s', (exportType) => {
        // Given: the checked default-looking row still represents an explicit card override.
        mockedGetExportMenuItem.mockReturnValue(
            createMock<NonNullable<ReturnType<typeof getExportMenuItem>>>({exportType, data: [{keyForList: 'same-account', value: '', text: 'Default account', isSelected: true}]}),
        );
        jest.mocked(useCardsList).mockReturnValue(createMock<ReturnType<typeof useCardsList>>([{[CARD_ID]: {fundID: '44', nameValuePairs: {[exportType]: 'same-account'}}}]));
        render(pageElement());
        expect(currentProps().confirmButtonOptions?.isDisabled).toBe(true);
        // When: the same row is explicitly selected to follow the program default instead.
        selectKey('same-account');
        expect(currentProps().confirmButtonOptions?.isDisabled).toBe(false);
        save();
        // Then: empty string clears the persisted override instead of being rejected as unchanged.
        expect(setCompanyCardExportAccount).toHaveBeenCalledWith('policy1', 44, '07', exportType, '', 'feed');
    });

    it('does not enable a no-op Save when the card already inherits its default', () => {
        // Given: the default account is selected without a custom card NVP.
        mockedGetExportMenuItem.mockReturnValue(
            createMock<NonNullable<ReturnType<typeof getExportMenuItem>>>({
                exportType: CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_RILLET_EXPORT_ACCOUNT,
                data: [{keyForList: 'default-account', value: '', isSelected: true}],
            }),
        );
        render(pageElement());
        // When: the same inherited default is selected again.
        selectKey('default-account');
        save();
        // Then: no semantic change is submitted.
        expect(currentProps().confirmButtonOptions?.isDisabled).toBe(true);
        expect(setCompanyCardExportAccount).not.toHaveBeenCalled();
    });

    it('saves a choice hidden by search from the full original option set', () => {
        // Given: a choice has been staged.
        render(pageElement());
        selectKey('new');
        // When: search hides all rows before Save.
        act(() => currentProps().textInputOptions?.onChangeText?.('not present'));
        expect(currentProps().data).toEqual([]);
        save();
        // Then: filtering did not lose the staged account ID.
        expect(setCompanyCardExportAccount).toHaveBeenCalledWith('policy1', 44, '07', CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_RILLET_EXPORT_ACCOUNT, 'new', 'feed');
    });

    it.each([
        ['44', 44],
        ['0', 0],
        [undefined, 1],
    ] as const)('preserves nullish fund-ID precedence for %s', (fundID, expectedID) => {
        // Given: a card fund ID or the domain/workspace fallback.
        jest.mocked(useCardsList).mockReturnValue(createMock<ReturnType<typeof useCardsList>>([{[CARD_ID]: {fundID}}]));
        render(pageElement());
        // When: a changed account is saved.
        selectKey('new');
        save();
        // Then: even a zero fund ID retains precedence over the fallback.
        expect(setCompanyCardExportAccount).toHaveBeenCalledWith('policy1', expectedID, '07', CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_RILLET_EXPORT_ACCOUNT, 'new', 'feed');
    });

    it.each([false, true])('retains the correct card-feature guards for Expensify=%s', (isExpensify) => {
        // Given: either company or Expensify card details opened the shared page.
        jest.mocked(isExpensifyCard).mockReturnValue(isExpensify);
        // When: the page renders.
        render(pageElement());
        // Then: staging does not change the feature/permission category forwarded to SelectionScreen.
        expect(currentProps().policyFeature).toBe(isExpensify ? CONST.POLICY.POLICY_FEATURE.EXPENSIFY_CARD : CONST.POLICY.POLICY_FEATURE.COMPANY_CARDS);
        expect(currentProps().featureName).toBe(isExpensify ? CONST.POLICY.MORE_FEATURES.ARE_EXPENSIFY_CARDS_ENABLED : CONST.POLICY.MORE_FEATURES.ARE_COMPANY_CARDS_ENABLED);
    });

    it('permits retry when export metadata arrives after an aborted Save', () => {
        // Given: options have loaded before their export-type metadata.
        const data = buildExportData(2, 0);
        mockedGetExportMenuItem.mockReturnValue(createMock<NonNullable<ReturnType<typeof getExportMenuItem>>>({data}));
        const page = render(pageElement());
        selectKey('acct02');
        save();
        expect(setCompanyCardExportAccount).not.toHaveBeenCalled();
        // When: valid metadata arrives without remounting, and Save is retried.
        mockedGetExportMenuItem.mockReturnValue(
            createMock<NonNullable<ReturnType<typeof getExportMenuItem>>>({data, exportType: CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_RILLET_EXPORT_ACCOUNT}),
        );
        page.rerender(pageElement());
        save();
        // Then: the aborted attempt did not lock submission for the lifetime of the page.
        expect(setCompanyCardExportAccount).toHaveBeenCalledTimes(1);
    });

    it('pins the initially selected export account to the top on open', () => {
        // 13 options (> STANDARD_LIST_ITEM_LIMIT), saved one in the middle.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- test builds only the fields this page reads
        mockedGetExportMenuItem.mockReturnValue({data: buildExportData(13, 6), exportType: 'exportType'} as never);
        render(pageElement());

        const props = getScreenProps();
        expect(props?.data.at(0)?.value).toBe('acct07');
        expect(props?.data.at(0)?.isSelected).toBe(true);
        // "acct01" would be first if nothing were pinned.
        expect(props?.data.at(0)?.value).not.toBe('acct01');
        expect(props?.initiallyFocusedOptionKey).toBe('acct07');
        expect(props?.shouldUpdateFocusedIndex).toBe(true);
    });

    it('does not reorder when the list is under the item-limit threshold', () => {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- test builds only the fields this page reads
        mockedGetExportMenuItem.mockReturnValue({data: buildExportData(5, 3), exportType: 'exportType'} as never);
        render(pageElement());

        const props = getScreenProps();
        // Below the threshold moveInitialSelectionToTop is a no-op, so the natural order is kept.
        expect(props?.data.at(0)?.value).toBe('acct01');
    });

    it('shows a Limited Copilot the no-access screen instead of the picker', () => {
        // Given a Limited Copilot, whom Auth rejects on SetCardExportAccount, opening the picker from any entry point or a deep link
        jest.mocked(useDelegateNoAccessState).mockReturnValue({isActingAsDelegate: true, isDelegateAccessRestricted: true});

        // When the page renders
        render(pageElement());

        // Then the picker never mounts, and Back returns to the page the picker was opened from
        expect(SelectionScreen).not.toHaveBeenCalled();
        const noAccessProps = jest.mocked(DelegateNoAccessWrapper).mock.lastCall?.[0];
        expect(noAccessProps?.accessDeniedVariants).toEqual([CONST.DELEGATE.DENIED_ACCESS_VARIANTS.SUBMITTER]);
        act(() => noAccessProps?.onBackButtonPress?.());
        expect(Navigation.goBack).toHaveBeenCalledWith('workspaces/policy1/company-cards/company-card-details/feed/07');
        expect(setCompanyCardExportAccount).not.toHaveBeenCalled();
    });
});
