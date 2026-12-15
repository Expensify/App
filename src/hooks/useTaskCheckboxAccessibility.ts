import Accessibility from '@libs/Accessibility';
import shouldBreakAccessibilityGrouping from '@libs/shouldBreakAccessibilityGrouping';

import {useId, useState} from 'react';

import useAccessibilityAnnouncement from './useAccessibilityAnnouncement';
import useIsFSLabelMasked from './useIsFSLabelMasked';
import useLocalize from './useLocalize';

function useTaskCheckboxAccessibility(isCompletedFromOnyx: boolean, taskTitlePlainText: string) {
    const {translate} = useLocalize();
    // In a masked chat on the web the title stays out of the labels and hints, which FullStory records as they are
    const isTitleMasked = useIsFSLabelMasked();
    const recordableTitle = isTitleMasked ? '' : taskTitlePlainText;
    const isScreenReaderActive = Accessibility.useScreenReaderStatus();
    const shouldBreakGrouping = shouldBreakAccessibilityGrouping();
    const shouldSplitTaskAccessibilityTargets = shouldBreakGrouping && isScreenReaderActive;

    // Local state provides immediate feedback for VoiceOver after toggling the checkbox,
    // since Onyx updates asynchronously and the screen reader would announce the stale state.
    const [prevIsCompletedFromOnyx, setPrevIsCompletedFromOnyx] = useState(isCompletedFromOnyx);
    const [localIsCompleted, setLocalIsCompleted] = useState(isCompletedFromOnyx);
    const [taskCheckboxAnnouncement, setTaskCheckboxAnnouncement] = useState<{message: string; key: number}>();

    if (prevIsCompletedFromOnyx !== isCompletedFromOnyx) {
        setPrevIsCompletedFromOnyx(isCompletedFromOnyx);
        setLocalIsCompleted(isCompletedFromOnyx);
    }

    const isCompleted = shouldSplitTaskAccessibilityTargets ? localIsCompleted : isCompletedFromOnyx;
    const shouldAnnounceTaskCheckboxState = shouldSplitTaskAccessibilityTargets && !!taskCheckboxAnnouncement;

    useAccessibilityAnnouncement(taskCheckboxAnnouncement?.message ?? '', shouldAnnounceTaskCheckboxState, {announcementKey: taskCheckboxAnnouncement?.key});

    // A masked title gets no label, so screen readers name the card and the title from their (masked) content and each task
    // still reads differently. The checkbox keeps the generic label because its only content is the check mark.
    let taskAccessibilityLabel = '';
    if (recordableTitle) {
        taskAccessibilityLabel = `${translate('task.task')}: ${recordableTitle}`;
    } else if (!isTitleMasked) {
        taskAccessibilityLabel = translate('task.task');
    }
    const taskCheckboxAccessibilityLabel = shouldSplitTaskAccessibilityTargets || !taskAccessibilityLabel ? translate('task.task') : taskAccessibilityLabel;
    const taskCheckboxAccessibilityHint = shouldSplitTaskAccessibilityTargets && recordableTitle ? recordableTitle : undefined;
    // A masked title stays out of the checkbox's label, so every task's checkbox would sound the same. On the web the checkbox points
    // at the (masked) title instead, which only records an ID, so screen readers read the title as its description
    const taskTitleNativeID = useId();
    const taskCheckboxAccessibilityDescribedBy = isTitleMasked && !!taskTitlePlainText ? taskTitleNativeID : undefined;
    // NativeGenericPressable falls back to accessibilityLabel when hint is undefined. Use an empty string to avoid
    // duplicating the full task title as a hint on the title pressable, since its label already includes the title.
    const titlePressableAccessibilityHint = shouldSplitTaskAccessibilityTargets ? '' : undefined;

    const updateTaskCheckboxStateForAccessibility = (currentIsCompleted: boolean) => {
        if (!shouldSplitTaskAccessibilityTargets) {
            return;
        }

        const willBeCompleted = !currentIsCompleted;
        setLocalIsCompleted(willBeCompleted);
        setTaskCheckboxAnnouncement((currentAnnouncement) => ({
            message: willBeCompleted ? translate('task.messages.completed') : translate('task.messages.reopened'),
            key: (currentAnnouncement?.key ?? 0) + 1,
        }));
    };

    return {
        isCompleted,
        shouldSplitTaskAccessibilityTargets,
        taskAccessibilityLabel,
        taskCheckboxAccessibilityLabel,
        taskCheckboxAccessibilityHint,
        taskCheckboxAccessibilityDescribedBy,
        taskTitleNativeID,
        titlePressableAccessibilityHint,
        updateTaskCheckboxStateForAccessibility,
    };
}

export default useTaskCheckboxAccessibility;
