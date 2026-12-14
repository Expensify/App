import {fireEvent, render, screen} from '@testing-library/react-native';

import AccountManagerLinkRenderer from '@components/HTMLEngineProvider/HTMLRenderers/AccountManagerLinkRenderer';

import React from 'react';

jest.mock('@components/HTMLEngineProvider/htmlEngineUtils', () => ({
    isChildOfRBR: jest.fn(() => false),
    getFontSizeOfRBRChild: jest.fn(() => 15),
}));

const mockUseRendererProps = jest.fn();

jest.mock('@native-html/render', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actual = jest.requireActual('@native-html/render');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        TNodeChildrenRenderer: ({tnode}: {tnode: {mockText?: string}}) => tnode.mockText ?? 'Account Manager',
        useRendererProps: () => mockUseRendererProps() as unknown,
    };
});

const createMockTNode = (text = 'Account Manager') => ({
    type: 'phrasing',
    mockText: text,
    domNode: {
        name: 'account-manager-link',
        attribs: {},
    },
    children: [],
    parent: null,
    nodeIndex: 0,
});

describe('AccountManagerLinkRenderer', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('should render the link with correct text', () => {
        // Given no press handler from the screen rendering the link
        mockUseRendererProps.mockReturnValue(undefined);

        // When the link renders
        // @ts-expect-error Ignoring type errors for testing purposes
        render(<AccountManagerLinkRenderer tnode={createMockTNode('Account Manager')} />);

        // Then its text is still shown
        expect(screen.getByText('Account Manager')).toBeTruthy();
    });

    it('should call the press handler from the screen on each press', () => {
        // Given a screen that knows which account manager to open
        const onPress = jest.fn();
        mockUseRendererProps.mockReturnValue({onPress});

        // @ts-expect-error Ignoring type errors for testing purposes
        render(<AccountManagerLinkRenderer tnode={createMockTNode('Account Manager')} />);

        // When the link is pressed several times
        const link = screen.getByText('Account Manager');
        fireEvent.press(link);
        fireEvent.press(link);

        // Then the screen opens the account manager chat each time
        expect(onPress).toHaveBeenCalledTimes(2);
    });

    it('should do nothing when pressed without a press handler', () => {
        // Given no press handler, as when the link is shown outside a screen that knows the account manager
        mockUseRendererProps.mockReturnValue(undefined);

        // @ts-expect-error Ignoring type errors for testing purposes
        render(<AccountManagerLinkRenderer tnode={createMockTNode('Account Manager')} />);

        // When the link is pressed, then pressing it doesn't throw
        expect(() => fireEvent.press(screen.getByText('Account Manager'))).not.toThrow();
    });
});
