import {render, screen} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import MenuItem from '@components/MenuItem';

import getOperatingSystem from '@libs/getOperatingSystem';
import getPlatform from '@libs/getPlatform';

import CONST from '@src/CONST';

import type {SvgProps} from 'react-native-svg';

import React from 'react';

import {translateLocal} from '../../utils/TestHelper';

const mockNewWindowIcon: React.FC<SvgProps> = () => null;
const mockLinkIcon: React.FC<SvgProps> = () => null;
const mockDownloadIcon: React.FC<SvgProps> = () => null;
const mockCheckmarkIcon: React.FC<SvgProps> = () => null;
const mockRenderHTML = jest.fn<null, [{html: string; isSelectable?: boolean}]>(() => null);

jest.mock('@components/RenderHTML', () => ({
    __esModule: true,
    default: (props: {html: string; isSelectable?: boolean}) => mockRenderHTML(props),
}));

jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyExpensifyIcons: jest.fn(() => ({
        NewWindow: mockNewWindowIcon,
    })),
}));

jest.mock('@libs/getPlatform', () => jest.fn());
jest.mock('@libs/getOperatingSystem', () => jest.fn());

const mockedGetPlatform = jest.mocked(getPlatform);
const mockedGetOperatingSystem = jest.mocked(getOperatingSystem);

function Wrapper({children}: {children: React.ReactNode}) {
    return <LocaleContextProvider>{children}</LocaleContextProvider>;
}

function SelectableHTMLMenuItem({isTitleSelectable = false}: {isTitleSelectable?: boolean}) {
    return (
        // eslint-disable-next-line hosted/no-deprecated-self-closing-jsx -- This test file verifies behavior that remains supported by the legacy MenuItem implementation.
        <MenuItem
            title="<strong>Formatted description</strong>"
            shouldRenderAsHTML
            isTitleSelectable={isTitleSelectable}
        />
    );
}

describe('MenuItem', () => {
    beforeEach(() => {
        mockRenderHTML.mockClear();
        mockedGetPlatform.mockReturnValue(CONST.PLATFORM.ANDROID);
        mockedGetOperatingSystem.mockReturnValue(CONST.OS.WINDOWS);
    });

    it('forwards selectable HTML titles to RenderHTML on web', () => {
        mockedGetPlatform.mockReturnValue(CONST.PLATFORM.WEB);

        render(
            <Wrapper>
                <SelectableHTMLMenuItem isTitleSelectable />
            </Wrapper>,
        );

        expect(mockRenderHTML).toHaveBeenCalledWith(expect.objectContaining({isSelectable: true}));
    });

    it('does not override HTML title selection when the title is not selectable', () => {
        mockedGetPlatform.mockReturnValue(CONST.PLATFORM.WEB);

        render(
            <Wrapper>
                <SelectableHTMLMenuItem />
            </Wrapper>,
        );

        expect(mockRenderHTML).toHaveBeenCalledWith(expect.objectContaining({isSelectable: undefined}));
    });

    it('does not override HTML title selection on native', () => {
        render(
            <Wrapper>
                <SelectableHTMLMenuItem isTitleSelectable />
            </Wrapper>,
        );

        expect(mockRenderHTML).toHaveBeenCalledWith(expect.objectContaining({isSelectable: undefined}));
    });

    describe('accessibility label with NewWindow icon', () => {
        it('appends "Opens in a new tab" to the accessibility label when iconRight is NewWindow', () => {
            const customLabel = 'Open external link';
            const opensInNewTabText = translateLocal('common.opensInNewTab');
            const expectedAccessibilityLabel = `${customLabel}. ${opensInNewTabText}`;

            render(
                <Wrapper>
                    <MenuItem
                        title={customLabel}
                        icon={mockLinkIcon}
                        iconRight={mockNewWindowIcon}
                        accessibilityLabel={customLabel}
                        onPress={() => {}}
                        sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    />
                </Wrapper>,
            );

            const menuItem = screen.getByLabelText(expectedAccessibilityLabel);
            expect(menuItem).toBeOnTheScreen();
        });

        it('uses default accessibility label (from title) with "Opens in a new tab" when iconRight is NewWindow and no accessibilityLabel is passed', () => {
            const title = 'Download app';
            const opensInNewTabText = translateLocal('common.opensInNewTab');
            const expectedAccessibilityLabel = `${title}. ${opensInNewTabText}`;

            render(
                <Wrapper>
                    <MenuItem
                        title={title}
                        icon={mockDownloadIcon}
                        iconRight={mockNewWindowIcon}
                        onPress={() => {}}
                        sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    />
                </Wrapper>,
            );

            const menuItem = screen.getByLabelText(expectedAccessibilityLabel);
            expect(menuItem).toBeOnTheScreen();
        });

        it('does not append "Opens in a new tab" when iconRight is not NewWindow', () => {
            const customLabel = 'Go to next';

            render(
                <Wrapper>
                    <MenuItem
                        title={customLabel}
                        icon={mockCheckmarkIcon}
                        iconRight={mockCheckmarkIcon}
                        accessibilityLabel={customLabel}
                        onPress={() => {}}
                        sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    />
                </Wrapper>,
            );

            const menuItem = screen.getByLabelText(customLabel);
            expect(menuItem).toBeOnTheScreen();
            expect(screen.queryByLabelText(`${customLabel}. ${translateLocal('common.opensInNewTab')}`)).not.toBeOnTheScreen();
        });
    });

    describe('context-menu accessibility hint', () => {
        it('adds the desktop web hint when a context menu is available on desktop web', () => {
            mockedGetPlatform.mockReturnValue(CONST.PLATFORM.WEB);
            const title = 'Help';
            const contextMenuHint = translateLocal('accessibilityHints.contextMenuAvailable');
            const expectedAccessibilityLabel = `${title}. ${contextMenuHint}`;

            render(
                <Wrapper>
                    <MenuItem
                        title={title}
                        icon={mockLinkIcon}
                        shouldShowContextMenuHint
                        onPress={() => {}}
                        sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    />
                </Wrapper>,
            );

            expect(screen.getByLabelText(expectedAccessibilityLabel)).toBeOnTheScreen();
            expect(screen.queryByAccessibilityHint(contextMenuHint)).not.toBeOnTheScreen();
        });

        it('adds the mac desktop web hint when a context menu is available on macos web', () => {
            mockedGetPlatform.mockReturnValue(CONST.PLATFORM.WEB);
            mockedGetOperatingSystem.mockReturnValue(CONST.OS.MAC_OS);
            const title = 'Help';
            const contextMenuHint = translateLocal('accessibilityHints.contextMenuAvailableMacOS');
            const expectedAccessibilityLabel = `${title}. ${contextMenuHint}`;

            render(
                <Wrapper>
                    <MenuItem
                        title={title}
                        icon={mockLinkIcon}
                        shouldShowContextMenuHint
                        onPress={() => {}}
                        sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    />
                </Wrapper>,
            );

            expect(screen.getByLabelText(expectedAccessibilityLabel)).toBeOnTheScreen();
            expect(screen.queryByAccessibilityHint(contextMenuHint)).not.toBeOnTheScreen();
        });

        it('adds the native hint when a context menu is available on native', () => {
            mockedGetPlatform.mockReturnValue(CONST.PLATFORM.ANDROID);
            const title = 'Help';
            const contextMenuHint = translateLocal('accessibilityHints.contextMenuAvailableNative');

            render(
                <Wrapper>
                    <MenuItem
                        title={title}
                        icon={mockLinkIcon}
                        shouldShowContextMenuHint
                        onPress={() => {}}
                        sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    />
                </Wrapper>,
            );

            expect(screen.getByAccessibilityHint(contextMenuHint)).toBeOnTheScreen();
        });

        it('does not repeat the label as the native hint when no context-menu hint is provided', () => {
            // Given a native menu item without a context menu
            mockedGetPlatform.mockReturnValue(CONST.PLATFORM.ANDROID);
            const title = 'Help';

            // When it renders
            render(
                <Wrapper>
                    <MenuItem
                        title={title}
                        icon={mockLinkIcon}
                        onPress={() => {}}
                        sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    />
                </Wrapper>,
            );

            // Then the title is only the label, because screen readers read a hint after the label and would say the title twice
            expect(screen.getByLabelText(title)).toBeOnTheScreen();
            expect(screen.queryByAccessibilityHint(title)).not.toBeOnTheScreen();
            expect(screen.queryByAccessibilityHint(translateLocal('accessibilityHints.contextMenuAvailable'))).not.toBeOnTheScreen();
            expect(screen.queryByAccessibilityHint(translateLocal('accessibilityHints.contextMenuAvailableNative'))).not.toBeOnTheScreen();
        });
    });
});
