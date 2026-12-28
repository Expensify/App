import {fireEvent, render, screen} from '@testing-library/react-native';

import HeaderTitle from '@components/Header/primitives/HeaderTitle';
import HeaderTitleText from '@components/HeaderTitle/HeaderTitleText';
import TextWithTooltip from '@components/TextWithTooltip';
import NativeTextWithTooltip from '@components/TextWithTooltip/index.native';
import type {TooltipExtendedProps} from '@components/Tooltip/types';

import type {View} from 'react-native';

import React from 'react';

jest.mock('@components/TextWithTooltip', () => jest.requireActual<{default: typeof TextWithTooltip}>('@components/TextWithTooltip/index.web.tsx'));

jest.mock('@components/Tooltip', () => {
    const mockReact = jest.requireActual<typeof React>('react');
    const {View: MockView} = jest.requireActual<{View: typeof View}>('react-native');
    return {
        __esModule: true,
        default: ({children, shouldRender, text}: TooltipExtendedProps) =>
            mockReact.createElement(MockView, {testID: shouldRender ? 'title-tooltip' : undefined, accessibilityLabel: shouldRender ? text : undefined}, children),
    };
});

describe('HeaderTitleText', () => {
    it.each([undefined, false])('does not mount tooltip measurement when shouldShowTooltip is %s', (shouldShowTooltip) => {
        // Given a shared heading that has not opted in to tooltips
        const title = 'Workspace settings';

        // When it is rendered with a single-line limit
        render(
            <HeaderTitleText
                shouldShowTooltip={shouldShowTooltip}
                numberOfLines={1}
            >
                {title}
            </HeaderTitleText>,
        );

        // Then it retains heading semantics without tooltip components or layout measurements
        const heading = screen.getByRole('header', {name: title});
        expect(heading).toHaveProp('numberOfLines', 1);
        expect(heading.props.onLayout).toBeUndefined();
        expect(screen.UNSAFE_queryByType(TextWithTooltip)).toBeNull();
    });

    it('forwards the composed header tooltip opt-in and leaves it disabled by default', () => {
        // Given a composed header without tooltip opt-in
        const {rerender} = render(<HeaderTitle title="Workspace settings" />);
        expect(screen.getByRole('header', {name: 'Workspace settings'}).props.onLayout).toBeUndefined();

        // When the caller explicitly enables tooltips
        rerender(
            <HeaderTitle
                title="Workspace settings"
                shouldShowTooltip
            />,
        );
        const heading = screen.getByRole('header', {name: 'Workspace settings'});
        const element: unknown = heading.parent?.instance;
        Object.defineProperties(element, {
            scrollWidth: {value: 200},
            offsetWidth: {value: 100},
            scrollHeight: {value: 20},
            offsetHeight: {value: 20},
        });
        fireEvent(heading, 'layout', {nativeEvent: {target: element}});

        // Then the full title is available in a tooltip
        expect(screen.getByTestId('title-tooltip')).toHaveProp('accessibilityLabel', 'Workspace settings');
    });

    it('enables the full-title tooltip only while the accessible heading is truncated', () => {
        // Given a header with a full accessible name and a single-line limit
        const title = 'A long workspace name that needs to remain readable';
        render(
            <HeaderTitleText
                numberOfLines={1}
                shouldShowTooltip
            >
                {title}
            </HeaderTitleText>,
        );
        const heading = screen.getByRole('header', {name: title});
        expect(heading).toHaveProp('numberOfLines', 1);
        let offsetWidth = 200;
        const element: unknown = heading.parent?.instance;
        Object.defineProperties(element, {
            scrollWidth: {value: 200},
            offsetWidth: {get: () => offsetWidth},
            scrollHeight: {value: 20},
            offsetHeight: {value: 20},
        });

        // When the title fits in its available space
        fireEvent(heading, 'layout', {nativeEvent: {target: element}});

        // Then hovering should not offer a redundant tooltip
        expect(screen.queryByTestId('title-tooltip')).toBeNull();

        // When a narrower layout truncates the title
        offsetWidth = 100;
        fireEvent(heading, 'layout', {nativeEvent: {target: element}});

        // Then the tooltip contains the entire title without losing heading semantics
        expect(screen.getByTestId('title-tooltip')).toHaveProp('accessibilityLabel', title);
        expect(heading).toHaveProp('selectable', true);
        expect(screen.getByRole('header', {name: title})).toBeOnTheScreen();

        // When the layout expands so the title fits again
        offsetWidth = 200;
        fireEvent(heading, 'layout', {nativeEvent: {target: element}});

        // Then the tooltip is disabled again
        expect(screen.queryByTestId('title-tooltip')).toBeNull();
    });

    it('preserves heading accessibility on native without requiring DOM measurements', () => {
        // Given a native title using the same accessibility props as the web heading
        const title = 'Workspace settings';

        // When the native text is rendered
        render(
            <NativeTextWithTooltip
                text={title}
                accessibilityRole="header"
                accessibilityLabel={title}
            />,
        );

        // Then assistive technology can identify the heading and its full name
        expect(screen.getByRole('header', {name: title})).toBeOnTheScreen();
    });

    it('resets tooltip eligibility when the title changes at unchanged dimensions', () => {
        // Given a truncated title with an enabled tooltip
        const {rerender} = render(
            <HeaderTitleText
                numberOfLines={1}
                shouldShowTooltip
            >
                Long workspace name
            </HeaderTitleText>,
        );
        const heading = screen.getByRole('header');
        const element: unknown = heading.parent?.instance;
        Object.defineProperties(element, {
            scrollWidth: {value: 200},
            offsetWidth: {value: 100},
            scrollHeight: {value: 20},
            offsetHeight: {value: 20},
        });
        fireEvent(heading, 'layout', {nativeEvent: {target: element}});
        expect(screen.getByTestId('title-tooltip')).toBeOnTheScreen();

        // When the workspace is renamed without changing the header's available dimensions
        rerender(
            <HeaderTitleText
                numberOfLines={1}
                shouldShowTooltip
            >
                Short
            </HeaderTitleText>,
        );

        // Then stale tooltip state is discarded and the new heading can be measured again
        expect(screen.queryByTestId('title-tooltip')).toBeNull();
        expect(screen.getByRole('header', {name: 'Short'})).toBeOnTheScreen();
    });
});
