import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import MenuItem from '@components/MenuItem';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import type * as NativeSingleExecution from '@hooks/useSingleExecution/index.native';

import {openExternalLink} from '@libs/actions/Link';
import fileDownload from '@libs/fileDownload';

import {showContextMenu} from '@pages/inbox/report/ContextMenu/ReportActionContextMenu';
import BusinessCentralPrerequisitesPage from '@pages/workspace/accounting/businessCentral/BusinessCentralPrerequisitesPage';
import DynamicSageIntacctPrerequisitesPage from '@pages/workspace/accounting/intacct/DynamicSageIntacctPrerequisitesPage';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';

import type {ComponentProps} from 'react';

import React from 'react';

import createMock from '../../../../utils/createMock';
import {translateLocal} from '../../../../utils/TestHelper';

jest.mock('@react-navigation/native');
jest.mock('@hooks/useSingleExecution', () => jest.requireActual<typeof NativeSingleExecution>('@hooks/useSingleExecution/index.native'));
// Keep execution pending to verify appearance and repeated presses independently.
jest.mock('@libs/Navigation/runAfterPredictedTransition', () => () => ({cancel: jest.fn()}));
jest.mock('@hooks/useDynamicBackPath', () => () => undefined);
jest.mock('@libs/actions/Link', () => ({openExternalLink: jest.fn()}));
jest.mock('@libs/fileDownload', () => jest.fn());
jest.mock('@pages/inbox/report/ContextMenu/ReportActionContextMenu', () => ({showContextMenu: jest.fn()}));

describe('Accounting prerequisite rows', () => {
    beforeAll(() => IntlStore.load(CONST.LOCALES.EN));
    beforeEach(() => jest.clearAllMocks());

    it.each([
        {
            name: 'Business Central',
            page: <BusinessCentralPrerequisitesPage {...createMock<ComponentProps<typeof BusinessCentralPrerequisitesPage>>({route: {params: {policyID: 'target'}}})} />,
            title: 'workspace.businessCentral.followSteps' as const,
            link: CONST.BUSINESS_CENTRAL_HELP_URL,
        },
        {
            name: 'Sage Intacct',
            page: <DynamicSageIntacctPrerequisitesPage {...createMock<ComponentProps<typeof DynamicSageIntacctPrerequisitesPage>>({route: {params: {policyID: 'target'}}})} />,
            title: 'workspace.intacct.followSteps' as const,
            link: CONST.HOW_TO_CONNECT_TO_SAGE_INTACCT,
        },
    ])('keeps the $name instructions and link context menu', ({page, title, link}) => {
        // Given the actual prerequisite rows.
        render(<ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>{page}</ComposeProviders>);

        // When the instructions are pressed and then long-pressed.
        const row = screen.getByText(translateLocal(title));
        fireEvent.press(row, {nativeEvent: {}});
        fireEvent(row, 'longPress', {preventDefault: jest.fn()});

        // Then the original URL opens and remains available through the row's context menu.
        expect(openExternalLink).toHaveBeenCalledWith(link);
        expect(showContextMenu).toHaveBeenCalledWith(expect.objectContaining({selection: link, type: CONST.CONTEXT_MENU_TYPES.LINK}));
        for (const prerequisiteRow of screen.UNSAFE_getAllByType(MenuItem.Root)) {
            expect(prerequisiteRow.props.isDisabled).not.toBe(true);
        }
        fireEvent.press(row, {nativeEvent: {}});
        expect(openExternalLink).toHaveBeenCalledTimes(1);
    });

    it('downloads the Sage Intacct package rather than opening its URL as a regular link', () => {
        // Given the Sage Intacct prerequisite download row.
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <DynamicSageIntacctPrerequisitesPage {...createMock<ComponentProps<typeof DynamicSageIntacctPrerequisitesPage>>({route: {params: {policyID: 'target'}}})} />
            </ComposeProviders>,
        );

        // When the package is selected.
        fireEvent.press(screen.getByText(translateLocal('workspace.intacct.downloadExpensifyPackage')), {nativeEvent: {}});
        const downloadRow = screen.getByText(translateLocal('workspace.intacct.downloadExpensifyPackage'));
        const instructionsRow = screen.getByText(translateLocal('workspace.intacct.followSteps'));
        for (const prerequisiteRow of screen.UNSAFE_getAllByType(MenuItem.Root)) {
            expect(prerequisiteRow.props.isDisabled).not.toBe(true);
        }
        fireEvent.press(downloadRow, {nativeEvent: {}});
        fireEvent.press(instructionsRow, {nativeEvent: {}});

        // Then the shared native guard blocks both actions without applying disabled-row styling.
        expect(fileDownload).toHaveBeenCalledWith(expect.any(Function), CONST.EXPENSIFY_PACKAGE_FOR_SAGE_INTACCT, CONST.EXPENSIFY_PACKAGE_FOR_SAGE_INTACCT_FILE_NAME, '', true);
        expect(fileDownload).toHaveBeenCalledTimes(1);
        expect(openExternalLink).not.toHaveBeenCalled();
    });
});
