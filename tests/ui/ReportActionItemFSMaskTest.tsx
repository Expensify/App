import {act, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import FSClassView from '@components/FSClassView';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ScreenWrapper from '@components/ScreenWrapper';
import {PlaybackContextProvider} from '@components/VideoPlayerContexts/PlaybackContext';

import {setHasRadio} from '@libs/NetworkState';

import ReportActionItem from '@pages/inbox/report/ReportActionItem';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import type {ReactElement} from 'react';

import {PortalProvider} from '@gorhom/portal';
import * as NativeNavigation from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import {mergePersonalDetailsList} from '../utils/PersonalDetailsTestUtils';
import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';
import wrapOnyxWithWaitForBatchedUpdates from '../utils/wrapOnyxWithWaitForBatchedUpdates';

// The tests check the web, where FullStory records accessibility labels; Jest resolves the native file otherwise
let mockCanRecordAccessibilityLabels = true;
jest.mock('@libs/Fullstory/canRecordAccessibilityLabels', () => () => mockCanRecordAccessibilityLabels);
jest.mock('@react-navigation/native');
jest.mock('@libs/actions/Link', () => ({
    openLink: jest.fn(),
    openOldDotLink: jest.fn(),
    openExternalLink: jest.fn(),
    openTravelDotLink: jest.fn(),
    openReportFromDeepLink: jest.fn(),
    getTravelDotLink: jest.fn(),
    buildOldDotURL: jest.fn(),
    buildTravelDotURL: jest.fn(),
    getInternalNewExpensifyPath: () => '',
    getInternalExpensifyPath: () => '',
}));
jest.mock('@hooks/useCardFeedsForDisplay', () => jest.fn(() => ({defaultCardFeed: null, cardFeedsByPolicy: {}})));

const ACTOR_ACCOUNT_ID = 123456789;
const ACTOR_NAME = 'Audit Tester';
const MESSAGE = 'See you at the clinic tomorrow';

const action = createMock<ReportAction>({
    reportActionID: '12345',
    actorAccountID: ACTOR_ACCOUNT_ID,
    created: '2025-07-12 09:03:17.653',
    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
    shouldShow: true,
    person: [{type: 'TEXT', style: 'strong', text: ACTOR_NAME}],
    message: [{type: 'COMMENT', html: MESSAGE, text: MESSAGE}],
    originalMessage: {html: MESSAGE, whisperedTo: []},
});

function renderMessage({isMasked, displayAsGroup}: {isMasked: boolean; displayAsGroup: boolean}) {
    const item = (
        <ReportActionItem
            reportsParentHierarchy={undefined}
            chatReport={undefined}
            report={undefined}
            transactionThreadReport={undefined}
            parentReportAction={undefined}
            action={action}
            displayAsGroup={displayAsGroup}
            shouldDisplayNewMarker={false}
            isFirstVisibleReportAction={false}
        />
    );
    const chat: ReactElement = isMasked ? <FSClassView forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>{item}</FSClassView> : item;

    return render(
        <ComposeProviders
            components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, CurrencyListContextProvider, HTMLEngineProvider, PlaybackContextProvider]}
        >
            <ScreenWrapper testID="test">
                <PortalProvider>{chat}</PortalProvider>
            </ScreenWrapper>
        </ComposeProviders>,
    );
}

function getMessage() {
    return screen.getByHintText(translateLocal('accessibilityHints.chatMessage'));
}

describe('ReportActionItem FullStory masking', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        jest.spyOn(NativeNavigation, 'useRoute').mockReturnValue({key: '', name: ''});
    });

    beforeEach(async () => {
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
        setHasRadio(true);
        await act(async () => {
            await mergePersonalDetailsList({
                [ACTOR_ACCOUNT_ID]: {accountID: ACTOR_ACCOUNT_ID, displayName: ACTOR_NAME, login: 'audit.tester@test.com'},
            });
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        mockCanRecordAccessibilityLabels = true;
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('names an unmasked message after its sender, time and text', async () => {
        // Given a message in an unmasked chat, like a workspace chat
        // When it renders
        renderMessage({isMasked: false, displayAsGroup: false});
        await waitForBatchedUpdatesWithAct();

        // Then its label carries the sender and the text
        expect(getMessage().props.accessibilityLabel).toContain(ACTOR_NAME);
        expect(getMessage().props.accessibilityLabel).toContain(MESSAGE);
    });

    it('leaves a masked message unlabeled so it is named from its masked content', async () => {
        // Given a message in a masked chat, whose text FullStory would record if it went into the label
        // When it renders with its header, which shows the sender and the time
        renderMessage({isMasked: true, displayAsGroup: false});
        await waitForBatchedUpdatesWithAct();

        // Then the label is empty and nothing describes the message, since the header already names the sender
        expect(getMessage().props.accessibilityLabel).toBe('');
        expect(getMessage().props['aria-describedby']).toBeUndefined();
    });

    it('describes a grouped masked message by a hidden sender and time summary', async () => {
        // Given a masked message grouped under the previous one, so it has no header with its sender and time
        // When it renders
        renderMessage({isMasked: true, displayAsGroup: true});
        await waitForBatchedUpdatesWithAct();

        // Then the label stays empty, and on the web the message points at hidden text with the sender, which keeps the sender
        // and time out of a recorded attribute
        const message = getMessage();
        expect(message.props.accessibilityLabel).toBe('');
        const describedBy: unknown = message.props['aria-describedby'];
        expect(describedBy).toEqual(expect.any(String));
        const summary = screen.root.find((node) => typeof node.type === 'string' && node.props.nativeID === describedBy);
        expect(summary.props.children).toContain(ACTOR_NAME);
    });
    it('keeps the sender, time and text in the label of a grouped masked message on native', async () => {
        // Given a grouped message in a masked chat on native, where FullStory doesn't record accessibility labels
        mockCanRecordAccessibilityLabels = false;

        // When it renders
        renderMessage({isMasked: true, displayAsGroup: true});
        await waitForBatchedUpdatesWithAct();

        // Then screen readers get the sender and the text from the label, so nothing is lost on native
        expect(getMessage().props.accessibilityLabel).toContain(ACTOR_NAME);
        expect(getMessage().props.accessibilityLabel).toContain(MESSAGE);
        expect(getMessage().props['aria-describedby']).toBeUndefined();
    });
});
