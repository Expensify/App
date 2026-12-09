import {render, screen, waitFor} from '@testing-library/react-native';

import FSClassView from '@components/FSClassView';
import Text from '@components/Text';
import NativeBaseGenericTooltip from '@components/Tooltip/BaseGenericTooltip';
import type * as WebBaseGenericTooltipModule from '@components/Tooltip/BaseGenericTooltip/index';
import type {BaseGenericTooltipProps} from '@components/Tooltip/BaseGenericTooltip/types';

import CONST from '@src/CONST';

import type * as ReactDOMModule from 'react-dom';
import type {ReactTestInstance} from 'react-test-renderer';

import {PortalProvider} from '@gorhom/portal';
import React from 'react';
import {useSharedValue} from 'react-native-reanimated';

import {getViewPrototype} from '../utils/ReactNativeMockUtils';

// The web tooltip portals into document.body, which the native test renderer can't host, so it renders in place instead.
jest.mock('react-dom', () => ({
    ...jest.requireActual<typeof ReactDOMModule>('react-dom'),
    createPortal: (children: React.ReactNode) => children,
}));

const WebBaseGenericTooltip = jest.requireActual<typeof WebBaseGenericTooltipModule>('@components/Tooltip/BaseGenericTooltip/index.tsx').default;

const URL = 'https://clinic.example.com/appointments';

const TOOLTIP_PROPS: Omit<BaseGenericTooltipProps, 'animation'> = {
    windowWidth: 400,
    xOffset: 0,
    yOffset: 0,
    targetWidth: 100,
    targetHeight: 40,
    // Rendered as content rather than `text`, which takes the same class, because the web tooltip measures its content and only `View` can be measured here
    renderTooltipContent: () => <Text>{URL}</Text>,
};

// The rendered tooltip only reads how far its show animation got, so a fully shown value is enough.
function TooltipAtFullSize({Tooltip}: {Tooltip: React.ComponentType<BaseGenericTooltipProps>}) {
    const animation = useSharedValue(1);
    return (
        <Tooltip
            // eslint-disable-next-line react/jsx-props-no-spreading -- every case renders the same tooltip, only the platform differs
            {...TOOLTIP_PROPS}
            animation={animation}
        />
    );
}

function getTooltipTextClass(): unknown {
    // The native portal renders next to the masked view rather than inside it, so start from the URL and walk up to the closest class
    let node: ReactTestInstance | null = screen.getByText(URL);
    while (node && (typeof node.type !== 'string' || node.props.fsClass === undefined)) {
        node = node.parent;
    }
    return node?.props.fsClass;
}

// The web tooltip measures itself with the DOM API in a layout effect, which the mocked native View doesn't have.
beforeAll(() => {
    Reflect.defineProperty(getViewPrototype(), 'getBoundingClientRect', {value: () => ({width: 100, height: 40}), configurable: true});
});
afterAll(() => {
    Reflect.deleteProperty(getViewPrototype(), 'getBoundingClientRect');
});

describe.each([
    ['web', WebBaseGenericTooltip],
    ['native', NativeBaseGenericTooltip],
])('BaseGenericTooltip FullStory class on %s', (_platform, Tooltip) => {
    it('masks a tooltip anchored inside a masked view', async () => {
        // Given a tooltip anchored to a link in a masked chat, whose text is the link's URL
        // When it renders, in a portal away from the chat
        render(
            <PortalProvider>
                <FSClassView forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>
                    <TooltipAtFullSize Tooltip={Tooltip} />
                </FSClassView>
            </PortalProvider>,
        );

        // Then it takes the chat's class, so the URL isn't recorded. On native the portal mounts its content after the first render
        await waitFor(() => expect(getTooltipTextClass()).toBe(CONST.FULLSTORY.CLASS.MASK));
    });

    it('leaves a tooltip outside any masked view unmasked', async () => {
        // Given a tooltip anchored outside any masked view
        // When it renders
        render(
            <PortalProvider>
                <TooltipAtFullSize Tooltip={Tooltip} />
            </PortalProvider>,
        );

        // Then, with no masked view above it, it stays unmasked so its text is recorded
        await waitFor(() => expect(getTooltipTextClass()).toBe(CONST.FULLSTORY.CLASS.UNMASK));
    });
});
