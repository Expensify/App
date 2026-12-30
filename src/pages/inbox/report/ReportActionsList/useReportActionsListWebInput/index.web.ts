import type {UseReportActionsListWebInputParams} from '@pages/inbox/report/ReportActionsList/types';

/**
 * On web, jumps to the latest messages on the End key, and stops holding a linked message in place once the reader
 * moves the list with the keyboard, a scrollbar or a drag selection, which LegendList doesn't report as a user scroll.
 */
import {useIsFocused} from '@react-navigation/native';
import {useEffect, useEffectEvent} from 'react';
import {Platform} from 'react-native';

function useReportActionsListWebInput({legendListRef, listID, loadedInitialViewportListID, scrollToLatest, stopLinkedMessagePositioning}: UseReportActionsListWebInputParams) {
    const isFocused = useIsFocused();
    const jumpToLatest = useEffectEvent(scrollToLatest);
    const releaseLinkedAction = useEffectEvent(stopLinkedMessagePositioning);
    useEffect(() => {
        // Re-run once this list is ready, so the listener checks against its current scroll element.
        const shouldSkipEndKeyListener = Platform.OS !== 'web' || !isFocused || loadedInitialViewportListID !== listID;
        if (shouldSkipEndKeyListener) {
            return;
        }
        const scrollElement: unknown = legendListRef.current?.getScrollableNode();
        if (!(scrollElement instanceof HTMLElement)) {
            return;
        }
        const handleChatKey = (event: KeyboardEvent) => {
            if (shouldJumpToLatest(event, scrollElement)) {
                event.preventDefault();
                jumpToLatest();
                return;
            }
            // Browsers can page the list from a focused message or link. LegendList skips keys on those controls.
            if (!event.defaultPrevented && event.target instanceof Element && scrollElement.contains(event.target) && event.target.closest('button, a, [role="button"]')) {
                if (['PageUp', 'PageDown', 'Home', 'ArrowUp', 'ArrowDown', ' '].includes(event.key)) {
                    releaseLinkedAction();
                }
            }
        };
        // Overlay scrollbars and drag selection can move the list without a LegendList user-scroll event.
        scrollElement.addEventListener('pointerdown', releaseLinkedAction, {passive: true});
        // An empty click leaves focus on the body. Capture End before LegendList handles it on the scroller.
        document.addEventListener('keydown', handleChatKey, true);
        return () => {
            scrollElement.removeEventListener('pointerdown', releaseLinkedAction);
            document.removeEventListener('keydown', handleChatKey, true);
        };
    }, [isFocused, legendListRef, listID, loadedInitialViewportListID]);
}

function shouldJumpToLatest(event: KeyboardEvent, scrollElement: HTMLElement) {
    const isPlainEndKey = event.key === 'End' && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;
    if (!isPlainEndKey || event.defaultPrevented || !(event.target instanceof Element)) {
        return false;
    }
    const target = event.target;
    const isEditable = (target instanceof HTMLElement && target.isContentEditable) || !!target.closest('input, textarea, select');
    return !isEditable && (target === document.body || scrollElement.contains(target));
}

export default useReportActionsListWebInput;
