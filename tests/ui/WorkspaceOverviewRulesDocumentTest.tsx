import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import type PDFThumbnailProps from '@components/PDFThumbnail/types';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';

import {updatePolicyRulesDocument} from '@libs/actions/Policy/Policy';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import type {WorkspaceSplitNavigatorParamList} from '@navigation/types';

import WorkspaceOverviewPage from '@pages/workspace/WorkspaceOverviewPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import type {ReactNode} from 'react';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import * as LHNTestUtils from '../utils/LHNTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

TestHelper.setupGlobalFetchMock();

const POLICY_ID = 'overview-rules-document-test';
const OWNER_EMAIL = 'test@user.com';
const OWNER_ACCOUNT_ID = 1;
const PICKED_FILE = {name: 'rules.pdf', uri: 'blob:rules.pdf', type: 'application/pdf'};

const mockRenderedThumbnails: PDFThumbnailProps[] = [];
const mockShowConfirmModal = jest.fn();

// The validator is the only PDFThumbnail before a document is uploaded. Its callbacks are called by the test.
jest.mock('@components/PDFThumbnail', () => ({
    __esModule: true,
    default: (props: PDFThumbnailProps) => {
        mockRenderedThumbnails.push(props);
        return null;
    },
}));

// Picking a file opens no native dialog in Jest, so hand the file over right away.
jest.mock('@components/AttachmentPicker', () => ({
    __esModule: true,
    default: ({children}: {children: (props: {openPicker: (options: {onPicked: (files: Array<typeof PICKED_FILE>) => void}) => void}) => ReactNode}) =>
        children({openPicker: ({onPicked}) => onPicked([PICKED_FILE])}),
}));

jest.mock('@hooks/useConfirmModal', () => ({
    __esModule: true,
    default: () => ({showConfirmModal: mockShowConfirmModal}),
}));

jest.mock('@libs/actions/Policy/Policy', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/Policy/Policy'),
    updatePolicyRulesDocument: jest.fn(),
}));

const Stack = createPlatformStackNavigator<WorkspaceSplitNavigatorParamList>();

const renderPage = () =>
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <PortalProvider>
                <ModalProvider>
                    <NavigationContainer>
                        <Stack.Navigator initialRouteName={SCREENS.WORKSPACE.PROFILE}>
                            <Stack.Screen
                                name={SCREENS.WORKSPACE.PROFILE}
                                component={WorkspaceOverviewPage}
                                initialParams={{policyID: POLICY_ID}}
                            />
                        </Stack.Navigator>
                    </NavigationContainer>
                </ModalProvider>
            </PortalProvider>
        </ComposeProviders>,
    );

describe('WorkspaceOverviewPage rules document', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockRenderedThumbnails.length = 0;
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                ...LHNTestUtils.getFakePolicy(POLICY_ID),
                type: CONST.POLICY.TYPE.TEAM,
                role: CONST.POLICY.ROLE.ADMIN,
                owner: OWNER_EMAIL,
            });
        });
        await TestHelper.signInWithTestUser(OWNER_ACCOUNT_ID, OWNER_EMAIL);
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
    });

    it.each([
        ['uploads the document it could not check because the PDF.js worker is unavailable', 'worker', true],
        ['shows the corrupted file error instead of uploading a document that fails to load', 'document', false],
    ] as const)('%s', async (_, reason, shouldUpload) => {
        // Given an admin who picked a PDF as the workspace rules document, so it is being validated before upload
        renderPage();
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText(TestHelper.translateLocal('common.chooseFile')));
        await waitForBatchedUpdatesWithAct();
        const validator = mockRenderedThumbnails.at(-1);
        expect(validator?.previewSourceURL).toBe(PICKED_FILE.uri);

        // When the PDF can't be loaded for the given reason
        act(() => validator?.onLoadError?.(reason));

        // Then a worker failure, e.g. offline before the worker was cached, still uploads the file, while a broken file shows the error
        if (shouldUpload) {
            expect(updatePolicyRulesDocument).toHaveBeenCalledWith(POLICY_ID, PICKED_FILE, undefined);
            expect(mockShowConfirmModal).not.toHaveBeenCalled();
        } else {
            expect(updatePolicyRulesDocument).not.toHaveBeenCalled();
            expect(mockShowConfirmModal).toHaveBeenCalledWith(expect.objectContaining({prompt: TestHelper.translateLocal('attachmentPicker.errorWhileSelectingCorruptedAttachment')}));
        }
    });
});
