import {render as renderComponent, screen} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import TabSelectorItem from '@components/TabSelector/TabSelectorItem';
import Tooltip from '@components/Tooltip';

import getPlatform from '@libs/getPlatform';

import CONST from '@src/CONST';

import React from 'react';

import {translateLocal} from '../../utils/TestHelper';

// Mock the Tooltip component since it uses portals which aren't supported in RNTL
jest.mock('@components/Tooltip');
jest.mock('@libs/getPlatform', () => jest.fn(() => 'ios'));

function render(component: React.ReactElement) {
    return renderComponent(component, {wrapper: LocaleContextProvider});
}

// The mocked Tooltip renders nothing, so the tab is read from the element it wraps
function getTabAccessibilityLabel() {
    const tab = jest.mocked(Tooltip).mock.lastCall?.[0].children;
    return React.isValidElement<{accessibilityLabel?: string}>(tab) ? tab.props.accessibilityLabel : undefined;
}

describe('TabSelectorItem Component', () => {
    const title = 'Test Tab';
    const tabKey = 'test-tab';

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it.each([true, false])('shows and clears a standalone error dot when active is %s', (isActive) => {
        // Given a tab whose error state is independent of its selected state
        jest.mocked(Tooltip).mockImplementation(({children}) => children);

        // When an error is present
        const {rerender} = render(
            <TabSelectorItem
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                title={title}
                tabKey={tabKey}
                isActive={isActive}
                shouldShowRedDotIndicator
            />,
        );

        // Then the tab itself announces the error, since its label overrides its children
        expect(screen.getByRole(CONST.ROLE.TAB, {name: `${title}. ${translateLocal('common.yourReviewIsRequired')}`})).toBeOnTheScreen();
        expect(screen.getByLabelText(translateLocal('accessibilityHints.error'))).toBeOnTheScreen();

        // When the error is resolved
        rerender(
            <TabSelectorItem
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                title={title}
                tabKey={tabKey}
                isActive={isActive}
            />,
        );

        // Then the tab no longer announces an error after it has been repaired
        expect(screen.getByRole(CONST.ROLE.TAB, {name: title})).toBeOnTheScreen();
        expect(screen.queryByLabelText(translateLocal('accessibilityHints.error'))).not.toBeOnTheScreen();
    });

    it('should show tooltip for inactive tab with hidden label', () => {
        // Given an inactive tab with a hidden label
        render(
            <TabSelectorItem
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                title={title}
                shouldShowLabelWhenInactive={false}
                isActive={false}
                tabKey={tabKey}
            />,
        );

        // Then the tooltip should be rendered with correct content because the label is hidden
        expect(Tooltip).toHaveBeenCalledWith(
            expect.objectContaining({
                shouldRender: true,
                text: title,
            }),
            undefined,
        );
    });

    it('should not show tooltip for active tab', () => {
        // Given an active tab
        render(
            <TabSelectorItem
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                title={title}
                shouldShowLabelWhenInactive={false}
                isActive
                tabKey={tabKey}
            />,
        );

        // When hovering over the tab button
        // Then the tooltip should not render because the tab is active
        expect(Tooltip).toHaveBeenCalledWith(
            expect.objectContaining({
                shouldRender: false,
                text: title,
            }),
            undefined,
        );
    });

    it('should not show tooltip when label is visible', () => {
        // Given an inactive tab with visible label
        render(
            <TabSelectorItem
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                title={title}
                shouldShowLabelWhenInactive
                isActive={false}
                tabKey={tabKey}
            />,
        );

        // When hovering over the tab button
        // Then the tooltip should not render because the label is already visible
        expect(Tooltip).toHaveBeenCalledWith(
            expect.objectContaining({
                shouldRender: false,
                text: title,
            }),
            undefined,
        );
    });

    it('adds the question to the tab label on native', () => {
        // Given a tab answering a question on iOS, where the group around the tabs is not read
        jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.IOS);

        // When it renders with the question
        render(
            <TabSelectorItem
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                title="Person"
                tabKey={tabKey}
                groupAccessibilityLabel="Recipient type"
            />,
        );

        // Then screen readers hear the question with the tab
        expect(getTabAccessibilityLabel()).toBe('Person, Recipient type');
    });

    it('keeps the tab label as its title on web', () => {
        // Given a tab answering a question on web, where the group around the tabs carries the question
        jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.WEB);

        // When it renders with the question
        render(
            <TabSelectorItem
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                title="Person"
                tabKey={tabKey}
                groupAccessibilityLabel="Recipient type"
            />,
        );

        // Then the tab is read by its title alone, so the question is not read twice
        expect(getTabAccessibilityLabel()).toBe('Person');
    });

    it.each([CONST.PLATFORM.IOS, CONST.PLATFORM.WEB])('preserves the group label behavior with an error on %s', (platform) => {
        // Given the group question is announced differently on native and web
        jest.mocked(getPlatform).mockReturnValue(platform);

        // When a tab in that group needs attention
        render(
            <TabSelectorItem
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                title={title}
                tabKey={tabKey}
                groupAccessibilityLabel="Recipient type"
                shouldShowRedDotIndicator
            />,
        );

        // Then the error is announced without losing or duplicating the group question
        const expectedTitle = `${title}. ${translateLocal('common.yourReviewIsRequired')}`;
        expect(getTabAccessibilityLabel()).toBe(platform === CONST.PLATFORM.WEB ? expectedTitle : `${expectedTitle}, Recipient type`);
    });

    it('reads the badge as part of the tab name', () => {
        // Given a tab with a count badge drawn inside it
        jest.mocked(Tooltip).mockImplementation(({children}) => children);

        // When the tab renders
        render(
            <TabSelectorItem
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                title={title}
                tabKey={tabKey}
                badgeText="4"
            />,
        );

        // Then the tab's name carries the count, since its label replaces what it draws
        expect(screen.getByRole(CONST.ROLE.TAB, {name: `${title}, 4`})).toBeOnTheScreen();
    });
});
