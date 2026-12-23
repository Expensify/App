import {render, screen} from '@testing-library/react-native';

import StackedCard from '@components/SwipeableCardStack/StackedCard';
import type StackedCardContentProps from '@components/SwipeableCardStack/StackedCardContent/types';

import type {ComponentType} from 'react';

import React, {act} from 'react';
import {createRoot} from 'react-dom/client';
import {View} from 'react-native';
import {makeMutable} from 'react-native-reanimated';

/* eslint-disable testing-library/no-unnecessary-act -- the web case drives a react-dom root directly, so its renders and cleanup must be wrapped in React act. */

// Jest (jest-expo) resolves the `.native` variant by default, so the web entry points are required explicitly. The native
// card content renders no AlwaysPaintedView, so the native cases are unaffected.
jest.mock('@components/AlwaysPaintedView', () => jest.requireActual<Record<string, unknown>>('@components/AlwaysPaintedView/index.web.tsx'));
const WebStackedCardContent = jest.requireActual<{default: ComponentType<StackedCardContentProps>}>('@components/SwipeableCardStack/StackedCardContent/index.web.tsx').default;

function renderCard(isTop: boolean) {
    return render(
        <StackedCard
            index={isTop ? 0 : 1}
            isTop={isTop}
            progress={makeMutable(0)}
            cardHeights={makeMutable({})}
            translateX={makeMutable(0)}
            stackWidth={makeMutable(0)}
            hasShadow={false}
            hasLeft={false}
        >
            <View testID="cardContent" />
        </StackedCard>,
    );
}

type TestElement = ReturnType<typeof screen.getByTestId>;

function findAncestor(element: TestElement, hasProp: string) {
    let ancestor = element.parent;
    while (ancestor && !(hasProp in ancestor.props)) {
        ancestor = ancestor.parent;
    }
    return ancestor;
}

function findHostParent(element: TestElement) {
    let ancestor = element.parent;
    while (ancestor && typeof ancestor.type !== 'string') {
        ancestor = ancestor.parent;
    }
    return ancestor;
}

describe('StackedCard', () => {
    it.each([
        {name: 'takes the card behind out of accessibility and touches', isTop: false, expectedIsHidden: true, expectedPointerEvents: 'none'},
        {name: 'leaves the top card interactive', isTop: true, expectedIsHidden: false, expectedPointerEvents: 'auto'},
    ])('$name on native', ({isTop, expectedIsHidden, expectedPointerEvents}) => {
        // Given a card on top of the stack or behind it
        // When it renders on native
        renderCard(isTop);

        // Then only the card behind is hidden from the screen reader and takes no touches
        const card = findAncestor(screen.getByTestId('cardContent', {includeHiddenElements: true}), 'accessibilityElementsHidden');
        expect(card?.props.accessibilityElementsHidden).toBe(expectedIsHidden);
        expect(card?.props.importantForAccessibility).toBe(expectedIsHidden ? 'no-hide-descendants' : 'auto');
        expect(card?.props.pointerEvents).toBe(expectedPointerEvents);
    });

    it('renders the content of the card behind without a wrapper view on native', () => {
        // Given a card behind the top one
        // When it renders on native
        renderCard(false);

        // Then its content sits right in the view that measures the card's height, which the stack animates the card behind
        // to as the top card leaves
        const hostParent = findHostParent(screen.getByTestId('cardContent', {includeHiddenElements: true}));
        expect(hostParent?.props.onLayout).toEqual(expect.any(Function));
    });

    it.each([
        {name: 'makes the content of the card behind inert', inert: true},
        {name: 'leaves the content of the top card reachable', inert: false},
    ])('$name on web', ({inert}) => {
        const container = document.createElement('div');
        document.body.appendChild(container);
        const root = createRoot(container);

        // Given the content of a card on top of the stack or behind it
        // When it renders on web
        act(() => {
            root.render(
                <WebStackedCardContent inert={inert}>
                    <span data-testid="cardContent" />
                </WebStackedCardContent>,
            );
        });

        // Then only the content of the card behind is inert, which takes its buttons out of the tab order and the screen reader
        expect(container.querySelector('[data-testid="cardContent"]')?.closest('[inert]')).toEqual(inert ? expect.any(HTMLElement) : null);

        act(() => {
            root.unmount();
        });
        container.remove();
    });
});
