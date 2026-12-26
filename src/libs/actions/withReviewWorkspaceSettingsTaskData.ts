import type ONYXKEYS from '@src/ONYXKEYS';
import type {OnyxData} from '@src/types/onyx/Request';

import type {OnyxKey} from 'react-native-onyx';

/**
 * Optimistic Onyx data for completing an onboarding task, plus the optimistic TASK_COMPLETED action ID.
 * When the task is completed as a side effect of another command (shouldSendCompleteTaskRequest = false), the
 * caller forwards `completedTaskReportActionID` to that command so the backend reuses the same action instead of
 * creating a duplicate "marked as complete" action. The `OnyxData` shape is preserved so existing consumers that
 * only read optimistic/success/failure data keep working.
 *
 * Kept in its own file, separate from Task.ts, because Task.ts pulls in Navigation/ReportUtils/PolicyUtils and
 * other heavy modules that create a dependency cycle for some callers (e.g. src/libs/actions/connections/) -
 * this file has no such dependencies, so those callers import from here directly instead of from Task.ts.
 */
type OnboardingTaskCompletionOnyxData = OnyxData<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS> & {
    completedTaskReportActionID?: string;

    /** Runs the guided setup that creates the task already completed, for when the task does not exist yet */
    startGuidedSetup?: () => void;
};

/**
 * Merge the optimistic "Review your workspace settings" onboarding-task completion data into a workspace-settings
 * command's onyxData, so the task tick shares that command's success and failure fate. When the task does not exist
 * yet, this also starts the guided setup that creates it completed. Starting it here, rather than when the data is
 * built, means a save that sends no command, like one that changes nothing, leaves the task open.
 */
function withReviewWorkspaceSettingsTaskData<TKey extends OnyxKey>(onyxData: OnyxData<TKey>, reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData) {
    reviewWorkspaceSettingsTaskData.startGuidedSetup?.();

    return {
        ...onyxData,
        optimisticData: [...(onyxData.optimisticData ?? []), ...(reviewWorkspaceSettingsTaskData.optimisticData ?? [])],
        successData: [...(onyxData.successData ?? []), ...(reviewWorkspaceSettingsTaskData.successData ?? [])],
        failureData: [...(onyxData.failureData ?? []), ...(reviewWorkspaceSettingsTaskData.failureData ?? [])],
    };
}

export default withReviewWorkspaceSettingsTaskData;
export type {OnboardingTaskCompletionOnyxData};
