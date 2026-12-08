import {hasAcceptedTravelTerms, isMemberTravelAccessTurnedOff, isPolicyAdmin} from '@libs/PolicyUtils';

import colors from '@styles/theme/colors';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {emailSelector} from '@src/selectors/Session';

import useConfirmModal from './useConfirmModal';
import {useMemoizedLazyIllustrations} from './useLazyAsset';
import useLocalize from './useLocalize';
import useOnyx from './useOnyx';
import usePermissions from './usePermissions';
import usePolicy from './usePolicy';
import useStyleUtils from './useStyleUtils';
import useThemeStyles from './useThemeStyles';

type DefaultWorkspaceTravelGuardOptions = {
    /** Whether the default workspace must have finished travel setup, rather than only having the feature switched on */
    shouldRequireCompletedSetup?: boolean;
};

/**
 * A traveler is provisioned against their default workspace, so booking from any other workspace opens a session they
 * have no travel profile for, and a member an admin turned travel off for can't book with it at all. Returns a function
 * that shows the blocking modal and reports whether it blocked, so every Book travel entry point applies both checks.
 *
 * Callers that offer their own travel setup path pass shouldRequireCompletedSetup: false, so a default workspace with
 * unfinished setup reaches that path instead of a modal telling the user to enable what they already enabled.
 */
function useDefaultWorkspaceTravelGuard({shouldRequireCompletedSetup = true}: DefaultWorkspaceTravelGuardOptions = {}) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const illustrations = useMemoizedLazyIllustrations(['RocketDude']);
    const {showConfirmModal} = useConfirmModal();
    const [defaultPolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const defaultPolicy = usePolicy(defaultPolicyID);
    const [travelSettings] = useOnyx(ONYXKEYS.NVP_TRAVEL_SETTINGS);
    const [currentUserLogin] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const {isBetaEnabled} = usePermissions();

    const showBlockingModal = (title: string, prompt: string) => {
        showConfirmModal({
            title,
            titleStyles: styles.textHeadlineH1,
            titleContainerStyles: styles.mb2,
            prompt,
            promptStyles: styles.mb2,
            confirmText: translate('common.buttonConfirm'),
            shouldShowCancelButton: false,
            image: illustrations.RocketDude,
            imageStyles: StyleUtils.getBackgroundColorStyle(colors.ice600),
        });
    };

    const blockIfTravelUnavailable = () => {
        if (!defaultPolicy) {
            return false;
        }

        const isDefaultWorkspaceBookable = shouldRequireCompletedSetup
            ? defaultPolicy.isTravelEnabled && hasAcceptedTravelTerms(defaultPolicy, travelSettings)
            : defaultPolicy.isTravelEnabled;
        if (!isDefaultWorkspaceBookable) {
            showBlockingModal(translate('travel.defaultWorkspaceTravelDisabled.title'), translate('travel.defaultWorkspaceTravelDisabled.message'));
            return true;
        }

        if (isMemberTravelAccessTurnedOff(defaultPolicy, currentUserLogin)) {
            // An admin with the beta can turn their own access back on from the Members page, so they get that instead of being told to ask an admin.
            const message =
                isBetaEnabled(CONST.BETAS.TRAVEL_MEMBER_ACCESS) && isPolicyAdmin(defaultPolicy, currentUserLogin)
                    ? translate('travel.memberAccessDisabledModal.adminMessage')
                    : translate('travel.memberAccessDisabledModal.message');
            showBlockingModal(translate('travel.memberAccessDisabledModal.title'), message);
            return true;
        }

        return false;
    };

    return blockIfTravelUnavailable;
}

export default useDefaultWorkspaceTravelGuard;
