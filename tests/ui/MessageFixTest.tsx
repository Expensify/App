import {render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import MessageFix from '@pages/ViolationFixer/fixes/MessageFix';
import type ViolationFixProps from '@pages/ViolationFixer/fixes/types';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const mockMessages: string[] = [];

// The messages come from the violations' translations, which have tests of their own.
jest.mock('@pages/ViolationFixer/fixes/useViolationMessages', () => () => mockMessages);

async function renderMessageFix(messages: string[]) {
    mockMessages.splice(0, mockMessages.length, ...messages);
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
            <MessageFix {...createMock<ViolationFixProps>({fix: {violations: []}})} />
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
}

describe('MessageFix', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    it('renders a message with a link as a link, not as its HTML', async () => {
        // Given a broken bank connection, whose message links to where it is reconnected
        // When its row renders
        await renderMessageFix(['Bank connection needs re-authentication. <a href="https://new.expensify.com/workspaces/1/company-cards">Reconnect to match receipt</a>']);

        // Then the link shows as its text, as on the full expense, instead of the tags
        expect(screen.getByText('Reconnect to match receipt')).toBeOnTheScreen();
        expect(screen.queryByText(/<a href/)).toBeNull();
    });

    it('renders plain messages as typed', async () => {
        // Given messages without HTML, one with characters markdown would format
        // When their row renders
        await renderMessageFix(['Missing *Department*', 'Missing Project']);

        // Then the text shows exactly as written, one message per line
        expect(screen.getByText('Missing *Department*\nMissing Project')).toBeOnTheScreen();
    });
});
