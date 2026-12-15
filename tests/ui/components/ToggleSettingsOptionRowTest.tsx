import {fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import RenderHTML from '@components/RenderHTML';

import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import CONST from '@src/CONST';

import type ReactNative from 'react-native';

import React from 'react';

jest.mock('@components/RenderHTML', () => {
    const {Text} = jest.requireActual<typeof ReactNative>('react-native');
    return ({html}: {html: string}) => <Text testID="parsed-subtitle">{html}</Text>;
});

const SUBTITLE_STYLE = {paddingTop: 4};

function renderRow(shouldParseSubtitle: boolean) {
    return render(
        <ToggleSettingOptionRow
            title="Auto-pay approved reports"
            subtitle="Auto-pay is only available on the Control plan."
            subtitleStyle={SUBTITLE_STYLE}
            parsedSubtitleContainerStyle={SUBTITLE_STYLE}
            switchAccessibilityLabel="Auto-pay approved reports"
            switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.RULES.AUTO_PAY_APPROVED_REPORTS_SWITCH}
            shouldPlaceSubtitleBelowSwitch
            shouldParseSubtitle={shouldParseSubtitle}
            isActive={false}
            onToggle={jest.fn()}
        />,
    );
}

describe('ToggleSettingOptionRow', () => {
    it('renders composed title content and preserves switch accessibility and interaction', async () => {
        // Given a row with a composed HTML title instead of the default title
        const toggleSetting = jest.fn();
        render(
            <ToggleSettingOptionRow
                title="Default title"
                switchAccessibilityLabel="Pre-approve join requests from example.com"
                switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.OVERVIEW.SHARE_PRE_APPROVE_JOIN_REQUESTS}
                isActive={false}
                onToggle={toggleSetting}
            >
                <RenderHTML html="<comment>Pre-approve join requests from <strong>example.com</strong></comment>" />
            </ToggleSettingOptionRow>,
        );

        // When the switch next to the composed title is pressed
        const switchElement = screen.getByRole(CONST.ROLE.SWITCH, {name: 'Pre-approve join requests from example.com'});
        fireEvent.press(switchElement);

        // Then the composed title replaces the default without losing the switch's behavior
        expect(screen.getByText('<comment>Pre-approve join requests from <strong>example.com</strong></comment>')).toBeOnTheScreen();
        expect(screen.queryByText('Default title')).toBeNull();
        await waitFor(() => expect(toggleSetting).toHaveBeenCalledWith(true));
    });

    it('keeps the default title and inline subtitle when no children are provided', () => {
        // Given an existing caller that supplies a title and inline subtitle without children
        render(
            <ToggleSettingOptionRow
                title="Auto-pay approved reports"
                subtitle="Auto-pay is only available on the Control plan."
                switchAccessibilityLabel="Auto-pay approved reports"
                switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.RULES.AUTO_PAY_APPROVED_REPORTS_SWITCH}
                isActive={false}
                onToggle={jest.fn()}
            />,
        );

        // When the default content renders
        const title = screen.getByText('Auto-pay approved reports');
        const subtitle = screen.getByText('Auto-pay is only available on the Control plan.');

        // Then both remain visible to existing callers
        expect(title).toBeOnTheScreen();
        expect(subtitle).toBeOnTheScreen();
    });

    it('applies subtitleStyle to a plain-text subtitle', () => {
        // Given a row with a plain-text subtitle and a custom subtitle style
        renderRow(false);

        // When the subtitle renders
        const subtitle = screen.getByText('Auto-pay is only available on the Control plan.');

        // Then it gets the custom style
        expect(subtitle).toHaveStyle(SUBTITLE_STYLE);
    });

    it('applies parsedSubtitleContainerStyle to a parsed HTML subtitle so the row is as tall as with a plain-text subtitle', () => {
        // Given a row with a parsed HTML subtitle (e.g. one with an upgrade link) and a custom subtitle style
        renderRow(true);

        // When the subtitle renders
        const subtitleText = screen.getByTestId('parsed-subtitle');
        let subtitleWrapper = subtitleText.parent;
        while (subtitleWrapper && typeof subtitleWrapper.type !== 'string') {
            subtitleWrapper = subtitleWrapper.parent;
        }

        // Then its wrapper gets the same custom style as the plain-text subtitle
        expect(subtitleWrapper).toHaveStyle(SUBTITLE_STYLE);
    });

    it('reports switch taps to Sentry with the label its caller passed', () => {
        // Given a row rendered by a feature that passes its own Sentry label
        renderRow(false);

        // When Sentry reads the label of the tapped switch
        const switchElement = screen.getByRole(CONST.ROLE.SWITCH);

        // Then it gets the feature's label, so different toggles aren't grouped under one label
        expect(switchElement).toHaveProp('sentryLabel', CONST.SENTRY_LABEL.WORKSPACE.RULES.AUTO_PAY_APPROVED_REPORTS_SWITCH);
    });
});
