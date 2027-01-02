import {render} from '@testing-library/react-native';

import {isChildOfComment} from '@components/HTMLEngineProvider/htmlEngineUtils';
import AnchorPressOverrideContext from '@components/HTMLEngineProvider/HTMLRenderers/AnchorPressOverrideContext';
import AnchorRenderer from '@components/HTMLEngineProvider/HTMLRenderers/AnchorRenderer';

import {openLink} from '@libs/actions/Link';

import CONST from '@src/CONST';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {CustomRendererProps, TPhrasing, TText} from '@native-html/render';

import React from 'react';

import createMock from '../utils/createMock';

type MockAnchorProps = {onPress: () => void};
const mockCommentAnchor = jest.fn<null, [MockAnchorProps]>(() => null);
const mockTextLink = jest.fn<null, [MockAnchorProps & {sentryLabel: SentryLabel}]>(() => null);

jest.mock('@components/AnchorForCommentsOnly', () => ({__esModule: true, default: (props: MockAnchorProps) => mockCommentAnchor(props)}));
jest.mock('@components/TextLink', () => ({__esModule: true, default: (props: MockAnchorProps & {sentryLabel: SentryLabel}) => mockTextLink(props)}));
jest.mock('@components/OnyxListItemProvider', () => ({useSession: () => undefined}));
jest.mock('@hooks/useEnvironment', () => () => ({environmentURL: 'https://dev.new.expensify.com:8082/'}));
jest.mock('@hooks/useHover', () => () => ({hovered: false, bind: {}}));
jest.mock('@components/HTMLEngineProvider/htmlEngineUtils', () => ({
    isChildOfComment: jest.fn(),
    isChildOfTaskTitle: () => false,
    isDeletedNode: () => false,
    isChildOfRBR: () => false,
    isChildOfLabelText: () => false,
    isChildOfMutedTextLabel: () => false,
    isChildOfMutedTextXS: () => false,
    isChildOfMutedTextMicro: () => false,
    isChildOfAlertText: () => false,
}));
jest.mock('@libs/actions/Link', () => ({
    getInternalNewExpensifyPath: () => 'settings/preferences/home-address',
    getInternalExpensifyPath: () => '',
    openLink: jest.fn(),
}));

const href = 'https://new.expensify.com/settings/preferences/home-address';
const rendererProps = createMock<CustomRendererProps<TPhrasing | TText>>({
    tnode: {attributes: {href}, tagName: 'a', children: [], classes: [], parent: null},
});

describe('AnchorRenderer', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('keeps the shared Sentry label when overriding a non-comment link', () => {
        // Given a non-comment link with a scoped navigation override, as used by the card repair prompt
        jest.mocked(isChildOfComment).mockReturnValue(false);
        const pressOverride = jest.fn();
        render(
            <AnchorPressOverrideContext.Provider value={(linkHref) => (linkHref === href ? pressOverride : undefined)}>
                <AnchorRenderer {...rendererProps} />
            </AnchorPressOverrideContext.Provider>,
        );

        // When the shared labeled link is pressed
        const props = mockTextLink.mock.calls.at(-1)?.[0];
        expect(props?.sentryLabel).toBe(CONST.SENTRY_LABEL.HTML_RENDERER.LINK);
        props?.onPress();

        // Then the override handles navigation without losing the shared link or opening the URL twice
        expect(pressOverride).toHaveBeenCalledTimes(1);
        expect(openLink).not.toHaveBeenCalled();
    });

    it('prefers a scoped press override for a comment link', () => {
        // Given a scoped override for this message's anchor
        jest.mocked(isChildOfComment).mockReturnValue(true);
        const pressOverride = jest.fn();
        render(
            <AnchorPressOverrideContext.Provider value={(linkHref) => (linkHref === href ? pressOverride : undefined)}>
                <AnchorRenderer {...rendererProps} />
            </AnchorPressOverrideContext.Provider>,
        );

        // When the rendered link is pressed
        const props = mockCommentAnchor.mock.calls.at(0)?.[0];
        props?.onPress();

        // Then only the message-specific navigation runs, preserving the shared anchor itself
        expect(pressOverride).toHaveBeenCalledTimes(1);
        expect(openLink).not.toHaveBeenCalled();
    });

    it('keeps default handling for a link the scoped override does not cover', () => {
        // Given a message that overrides one of its links, and a second link the override leaves alone
        jest.mocked(isChildOfComment).mockReturnValue(true);
        render(
            <AnchorPressOverrideContext.Provider value={() => undefined}>
                <AnchorRenderer {...rendererProps} />
            </AnchorPressOverrideContext.Provider>,
        );

        // When the second link is pressed
        const props = mockCommentAnchor.mock.calls.at(0)?.[0];
        props?.onPress();

        // Then it opens its own URL, because one overridden link must not redirect the others in the message
        expect(openLink).toHaveBeenCalledWith(href, 'https://dev.new.expensify.com:8082/', false, undefined);
    });

    it('keeps default handling for a comment link without an override', () => {
        // Given an ordinary internal anchor with no surrounding override provider
        jest.mocked(isChildOfComment).mockReturnValue(true);
        render(<AnchorRenderer {...rendererProps} />);

        // When the rendered link is pressed
        const props = mockCommentAnchor.mock.calls.at(0)?.[0];
        props?.onPress();

        // Then existing links still use the standard link action
        expect(openLink).toHaveBeenCalledWith(href, 'https://dev.new.expensify.com:8082/', false, undefined);
    });
});
