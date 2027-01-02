import FocusTrapForModal from '@components/FocusTrap/FocusTrapForModal';
import Modal from '@components/Modal';
import ScreenWrapperContainer from '@components/ScreenWrapper/ScreenWrapperContainer';
import getSearchRouterPopoverLayout from '@components/Search/SearchRouter/getSearchRouterPopoverLayout';
import SearchRouter from '@components/Search/SearchRouter/SearchRouter';
import {useSearchRouterActions, useSearchRouterState} from '@components/Search/SearchRouter/SearchRouterContext';

import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useWindowDimensions from '@hooks/useWindowDimensions';

import {isMobileIOS} from '@libs/Browser';

import CONST from '@src/CONST';

import React, {useRef, useState} from 'react';

const isMobileWebIOS = isMobileIOS();

function SearchRouterModal() {
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {windowHeight} = useWindowDimensions();
    const {isSearchRouterDisplayed} = useSearchRouterState();
    const {closeSearchRouter} = useSearchRouterActions();
    const actionAfterModalHideRef = useRef<() => void>(undefined);
    const [shouldUnmountOnClose, setShouldUnmountOnClose] = useState(false);

    // On mWeb Safari, the input caret stuck for a moment while the modal is animating. So, we hide the caret until the animation is done.
    const [shouldHideInputCaret, setShouldHideInputCaret] = useState(isMobileWebIOS);

    const modalType = shouldUseNarrowLayout ? CONST.MODAL.MODAL_TYPE.CENTERED_SWIPEABLE_TO_RIGHT : CONST.MODAL.MODAL_TYPE.POPOVER;

    const closeSearchRouterAfterModalHide = (afterClose?: () => void) => {
        if (!isSearchRouterDisplayed) {
            afterClose?.();
            return;
        }

        actionAfterModalHideRef.current = afterClose;
        closeSearchRouter();
    };

    const closeSearchRouterForReport = (openReport: () => void) => {
        setShouldUnmountOnClose(isSearchRouterDisplayed);
        closeSearchRouterAfterModalHide(openReport);
    };

    const handleModalHide = () => {
        setShouldHideInputCaret(isMobileWebIOS);
        setShouldUnmountOnClose(false);
        actionAfterModalHideRef.current?.();
        actionAfterModalHideRef.current = undefined;
    };

    // The popover has no closing animation. Unmounting it runs handleModalHide in the same step as the close, so a picked chat opens
    // without delay and with no modal around it anymore. Otherwise its composer has to wait for the popover before it can take focus.
    if (shouldUnmountOnClose && !isSearchRouterDisplayed) {
        return null;
    }

    return (
        <Modal
            type={modalType}
            isVisible={isSearchRouterDisplayed}
            accessibilityLabel={translate('common.search')}
            // The popover is centered by spanning the anchor box across the whole window, so it stays centered on the
            // viewport whatever is behind it — the Side Panel included, which it renders above.
            popoverAnchorPosition={shouldUseNarrowLayout ? {right: 6, top: 6} : {left: 0, right: 0, top: getSearchRouterPopoverLayout(windowHeight).topOffset}}
            swipeDirection={shouldUseNarrowLayout ? CONST.SWIPE_DIRECTION.RIGHT : undefined}
            onClose={closeSearchRouter}
            onModalHide={handleModalHide}
            onModalShow={() => setShouldHideInputCaret(false)}
            shouldShowBackdrop={!shouldUseNarrowLayout}
            enableEdgeToEdgeBottomSafeAreaPadding
        >
            <ScreenWrapperContainer
                testID="SearchRouterModal"
                shouldEnableMaxHeight
                enableEdgeToEdgeBottomSafeAreaPadding
                includePaddingTop={false}
            >
                <FocusTrapForModal active={isSearchRouterDisplayed}>
                    <SearchRouter
                        onRouterClose={closeSearchRouterAfterModalHide}
                        onReportOpen={shouldUseNarrowLayout ? undefined : closeSearchRouterForReport}
                        shouldHideInputCaret={shouldHideInputCaret}
                        isSearchRouterDisplayed={isSearchRouterDisplayed}
                    />
                </FocusTrapForModal>
            </ScreenWrapperContainer>
        </Modal>
    );
}

export default SearchRouterModal;
