/** Renders the "Create your own" link with the real HTML engine, because AddAgentRuleSuggestionsTabTest replaces RenderHTML. */
import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useSuggestedAgentRules from '@hooks/useSuggestedAgentRules';

import {openLink} from '@libs/actions/Link';
import type * as Link from '@libs/actions/Link';

import AddAgentRuleSuggestionsTab from '@pages/workspace/rules/AgentRules/AddAgentRuleSuggestionsTab';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/useSuggestedAgentRules');
jest.mock('@libs/actions/Link', () => ({
    ...jest.requireActual<typeof Link>('@libs/actions/Link'),
    openLink: jest.fn(),
}));

const PRESS_EVENT = {nativeEvent: {}, preventDefault: jest.fn()};

describe('AddAgentRuleSuggestionsTab no-match link', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        await IntlStore.load(CONST.LOCALES.EN);
    });

    beforeEach(() => {
        jest.clearAllMocks();
    });

    /** Renders the tab with a search that matches no suggestion and returns the "Create your own" link */
    async function renderNoMatchLink(onCreateCustomRule: () => void) {
        jest.mocked(useSuggestedAgentRules).mockReturnValue({
            data: [{id: 'blockGambling', title: 'Block gambling', prompt: 'Block all spend from gambling websites', category: 'Merchant'}],
            isLoading: false,
        });
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                <AddAgentRuleSuggestionsTab
                    onSelectSuggestion={jest.fn()}
                    onCreateCustomRule={onCreateCustomRule}
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();
        fireEvent.changeText(screen.getByLabelText('Find a rule'), 'zzz-no-match');
        await waitForBatchedUpdatesWithAct();
        return screen.getByRole('link', {name: 'Create your own'});
    }

    it('creates a custom rule only when the link is pressed', async () => {
        // Given a search that matches no suggestion
        const onCreateCustomRule = jest.fn();
        const link = await renderNoMatchLink(onCreateCustomRule);

        // Then the link only shows, because the page must not leave the search before the admin asks for it
        expect(onCreateCustomRule).not.toHaveBeenCalled();

        // When the admin presses the link
        fireEvent.press(link, PRESS_EVENT);

        // Then the custom rule opens and no URL does, because the link has no address of its own
        expect(onCreateCustomRule).toHaveBeenCalledTimes(1);
        expect(openLink).not.toHaveBeenCalled();
    });

    it('creates a custom rule when the link is activated with the Enter key', async () => {
        // Given a search that matches no suggestion
        const onCreateCustomRule = jest.fn();
        const link = await renderNoMatchLink(onCreateCustomRule);

        // When a keyboard user focuses the link and presses Enter
        fireEvent(link, 'keyDown', {key: 'Enter', preventDefault: jest.fn()});

        // Then the custom rule opens and no URL does, because the override handles the key press as well as a tap
        expect(onCreateCustomRule).toHaveBeenCalledTimes(1);
        expect(openLink).not.toHaveBeenCalled();
    });
});
