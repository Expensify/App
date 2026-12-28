// A retained failed addition must not gain an anchor when workspace rows support links.
import {render} from '@testing-library/react-native';

import MenuItem from '@components/MenuItem';

import WorkspaceFieldsSection from '@pages/workspace/fields/WorkspaceFieldsSection';
import type {WorkspaceFieldsSectionProps} from '@pages/workspace/fields/WorkspaceFieldsSection';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import React from 'react';

import createMock from '../utils/createMock';

jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useLayoutSpacing', () => () => ({}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key, localeCompare: (a: string, b: string) => a.localeCompare(b)}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@hooks/useOnyx', () => () => [undefined]);
jest.mock('@hooks/useNetwork', () => () => ({isOffline: false}));
jest.mock('@hooks/useConfirmModal', () => () => ({showConfirmModal: jest.fn()}));
jest.mock('@hooks/usePolicyFeatureWriteAccess', () => () => ({canWrite: true, withReadOnlyFallback: jest.fn()}));
jest.mock('@userActions/Session', () => ({
    ...jest.requireActual<Record<string, unknown>>('@userActions/Session'),
    callIfAuthenticated: (callback: () => void) => callback,
    getLinkRouteIfAuthenticated: (route: string) => route,
}));
jest.mock('@userActions/Policy/ReportField', () => ({clearReportFieldErrors: jest.fn(), setInitialCreateReportFieldsForm: jest.fn()}));
jest.mock('@pages/workspace/accounting/utils', () => ({getCurrentAccountingIntegrationName: () => ''}));
jest.mock(
    '@components/Section',
    () =>
        ({children}: ChildrenProps) =>
            children,
);
jest.mock('@components/Text', () => () => null);
jest.mock(
    '@components/OfflineWithFeedback',
    () =>
        ({children}: ChildrenProps) =>
            children,
);
jest.mock('@components/MenuItem/presets/MenuItemSectionRoot', () => () => null);
jest.mock(
    '@pages/workspace/workflows/ToggleSettingsOptionRow',
    () =>
        ({subMenuItems}: {subMenuItems: React.ReactNode}) =>
            subMenuItems,
);
jest.mock('@shopify/flash-list', () => {
    const {Fragment} = jest.requireActual<typeof React>('react');
    return {
        FlashList: ({data, renderItem}: {data: Array<{keyForList: string}>; renderItem: (info: {item: unknown; index: number}) => React.ReactNode}) =>
            data.map((item, index) => <Fragment key={item.keyForList}>{renderItem({item, index})}</Fragment>),
    };
});
jest.mock('@components/MenuItem', () => {
    const passthrough = ({children}: ChildrenProps) => children;
    return {Root: jest.fn(passthrough), Row: passthrough, Content: passthrough, Title: () => null, Trailing: passthrough, RightLabel: () => null, Chevron: () => null};
});

describe('workspace field row navigation', () => {
    beforeEach(() => jest.clearAllMocks());

    it.each([false, true])('keeps pending rows navigable only before creation fails: %s', (hasError) => {
        // Given an error-free offline addition or a retained failed addition
        const fieldKey = 'expensify_test';
        const policy = createMock<Policy>({
            id: '1',
            type: CONST.POLICY.TYPE.CORPORATE,
            fieldList: {
                [fieldKey]: {
                    fieldID: 'test',
                    name: 'Test field',
                    type: CONST.REPORT_FIELD_TYPES.TEXT,
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    errors: hasError ? {save: 'Creation failed'} : undefined,
                },
            },
        });
        const props = createMock<WorkspaceFieldsSectionProps>({
            policy,
            policyID: policy.id,
            isEnabled: true,
            fieldFilter: () => true,
            getSettingsRoute: () => ROUTES.HOME,
            openFieldsPage: jest.fn(),
            rowSentryLabel: CONST.SENTRY_LABEL.WORKSPACE.INITIAL.REPORTS,
        });

        // When main's linked workspace rows render the pending field
        render(<WorkspaceFieldsSection {...props} />);
        const row = jest.mocked(MenuItem.Root).mock.calls.at(-1)?.[0];

        // Then failed rows expose neither click navigation nor a link, while offline additions retain both
        expect(row).toBeDefined();
        if (hasError) {
            expect(row?.onPress).toBeUndefined();
            expect(row?.linkRoute).toBeUndefined();
        } else {
            expect(row?.onPress).toEqual(expect.any(Function));
            expect(row?.linkRoute).toBe(ROUTES.HOME);
        }
    });
});
