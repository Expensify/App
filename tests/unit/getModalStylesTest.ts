import CONST from '@src/CONST';
import createThemeStyles from '@src/styles';
import {defaultTheme} from '@src/styles/theme';
import createStyleUtils from '@src/styles/utils';
import variables from '@src/styles/variables';

jest.mock('@libs/getPlatform', () => () => jest.requireActual<{default: typeof CONST}>('@src/CONST').default.PLATFORM.IOS);

const {getModalStyles, getModalPaddingStyles} = createStyleUtils(defaultTheme, createThemeStyles(defaultTheme));

const CARD_STYLE = {maxWidth: variables.wideMobileBottomDockedModalMaxWidth, alignSelf: 'center'};

describe('getModalStyles', () => {
    it.each([
        ['an unfolded iPhone Duo in landscape', {windowWidth: 951, windowHeight: 669}],
        ['an iPad in landscape', {windowWidth: 1180, windowHeight: 820}],
    ])('shows a bottom docked modal as a card in the middle of %s', (_device, window) => {
        // Given a native tablet-sized window held sideways and wider than the mobile breakpoint, where a sheet across the
        // whole window would be too wide
        const windowDimensions = {...window, isSmallScreenWidth: true, isInLandscapeMode: false};

        // When the styles of a bottom docked modal are computed
        const {modalContainerStyle} = getModalStyles({type: CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED, windowDimensions});

        // Then the sheet is a card limited in width and centered in the window
        expect(modalContainerStyle).toMatchObject(CARD_STYLE);
    });

    it('adds no side safe area padding to a bottom docked modal shown as a card', () => {
        // Given an unfolded iPhone Duo in landscape, whose window reports its vertical bar as a side inset
        const windowDimensions = {windowWidth: 951, windowHeight: 669, isSmallScreenWidth: true, isInLandscapeMode: false};
        const insets = {top: 0, right: 84, bottom: 34, left: 0};

        // When the paddings of a bottom docked modal are computed
        const {modalContainerStyle, shouldAddTopSafeAreaMargin, shouldAddBottomSafeAreaMargin, shouldAddTopSafeAreaPadding, shouldAddBottomSafeAreaPadding, shouldAddSideSafeAreaPadding} =
            getModalStyles({type: CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED, windowDimensions});
        const {paddingLeft, paddingRight} = getModalPaddingStyles({
            shouldAddTopSafeAreaMargin,
            shouldAddBottomSafeAreaMargin,
            shouldAddTopSafeAreaPadding,
            shouldAddBottomSafeAreaPadding,
            modalContainerStyle,
            insets,
            shouldAddSideSafeAreaPadding,
            hasVerticalBar: true,
        });

        // Then the card has no side padding, because it ends before the sides of the window and padding would only push its
        // content off center
        expect({paddingLeft, paddingRight}).toEqual({paddingLeft: 0, paddingRight: 0});
    });

    it.each([
        ['a phone held sideways', {windowWidth: 932, windowHeight: 430, isInLandscapeMode: true}],
        ['a folded iPhone Duo in landscape', {windowWidth: 678, windowHeight: 466, isInLandscapeMode: true}],
        ['an unfolded iPhone Duo in portrait', {windowWidth: 669, windowHeight: 951, isInLandscapeMode: false}],
        ['an iPad in portrait', {windowWidth: 820, windowHeight: 1180, isInLandscapeMode: false}],
        ['a 13-inch iPad in portrait', {windowWidth: 1032, windowHeight: 1376, isInLandscapeMode: false}],
    ])('keeps a bottom docked modal across the whole window on %s', (_device, window) => {
        // Given a native phone window held sideways, or a window held upright, which keeps sheets across its whole width
        const windowDimensions = {...window, isSmallScreenWidth: true};

        // When the styles of a bottom docked modal are computed
        const {modalContainerStyle} = getModalStyles({type: CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED, windowDimensions});

        // Then the sheet spans the window as before
        expect(modalContainerStyle).toMatchObject({width: '100%'});
        expect(modalContainerStyle).not.toHaveProperty('maxWidth');
    });

    it('keeps a bottom docked modal across the whole window on wide web', () => {
        // Given a wide web window, whose layout is not narrow
        const windowDimensions = {windowWidth: 1440, windowHeight: 900, isSmallScreenWidth: false, isInLandscapeMode: false};

        // When the styles of a bottom docked modal are computed
        const {modalContainerStyle} = getModalStyles({type: CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED, windowDimensions});

        // Then the sheet is not turned into a card, because only native narrow layouts in wide windows get one
        expect(modalContainerStyle).not.toHaveProperty('maxWidth');
    });
});
