import Button from '@components/Button';
import ButtonDisabledWhenOffline from '@components/Button/composed/ButtonDisabledWhenOffline';
import DotIndicatorMessage from '@components/DotIndicatorMessage';
import FormAlertWrapper from '@components/FormAlertWrapper';
import MenuItem from '@components/MenuItem';
import MenuItemAvatarNavigation from '@components/MenuItem/presets/MenuItemAvatarNavigation';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import RenderHTML from '@components/RenderHTML';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useAccessibilityAnnouncement from '@hooks/useAccessibilityAnnouncement';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useSafeAreaPaddings from '@hooks/useSafeAreaPaddings';
import type {SubPageProps} from '@hooks/useSubPage/types';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ForwardedFSClassProps, FSClass} from '@libs/Fullstory/types';
import type {BrickRoad} from '@libs/WorkspacesSettingsUtils';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {ReactNode} from 'react';

import {authTokenTypeSelector} from '@selectors/Session';
import React, {useState} from 'react';
import {View} from 'react-native';

type SummaryItem = {
    /** Unique key of the row */
    id: string;

    /** The label shown above the answer */
    description: string;

    /** The answer shown in the row */
    title: string | undefined;

    /** Whether the chevron is shown on the right of the row */
    shouldShowRightIcon: boolean;

    /** Called when the row is pressed */
    onPress: () => void;

    /** False for a row that opens nothing, so it is not announced as a button. Defaults to true. */
    interactive?: boolean;

    /** The row shows its answer but cannot be opened for now, such as offline */
    disabled?: boolean;

    /** The brick road indicator shown on the row */
    brickRoadIndicator?: BrickRoad;

    /** The error shown under the row */
    errorText?: string;

    /** The test ID of the row */
    testID?: string;

    /** Read by screen readers instead of the description and title */
    accessibilityLabel?: string;
};

/** A row for one entry of a repeated group, such as an owner, led by an avatar */
type SummaryAvatarRow = {
    /** Tells the row apart from an answer row */
    kind: 'avatar';

    /** Unique key of the row */
    id: string;

    /** The entry's name */
    title: string;

    /** The line under the name */
    description: string;

    /** The avatar shown on the left */
    avatarSource?: string;

    /** Called when the row is pressed */
    onPress: () => void;
};

/** The name of a repeated group, such as "Owners", shown above its entries since their rows don't carry it */
type SummaryLabelRow = {
    /** Tells the row apart from an answer row */
    kind: 'label';

    /** Unique key of the row */
    id: string;

    /** The group's name */
    title: string;
};

/** An error about a repeated group as a whole, such as too many entries, shown under its entries since their rows don't carry one */
type SummaryErrorRow = {
    /** Tells the row apart from an answer row */
    kind: 'error';

    /** Unique key of the row */
    id: string;

    /** The error message */
    title: string;
};

/** One row of a group: an answer, an entry of a repeated group, the name of a repeated group, or an error about a repeated group */
type SummaryGroupRow = SummaryItem | SummaryAvatarRow | SummaryLabelRow | SummaryErrorRow;

/** Answers under one heading. Used instead of `summaryItems` when the confirmation is split by section. */
type SummaryGroup = {
    /** Unique key of the group */
    id: string;

    /** The heading, left out when empty */
    name: string;

    /** The rows listed under the heading */
    rows: SummaryGroupRow[];
};

type ConfirmationStepProps = SubPageProps &
    ForwardedFSClassProps & {
        pageTitle: string;

        /** Text shown below the page title */
        pageSubtitle?: string;

        summaryItems?: SummaryItem[];

        /** Sections with their own heading, each holding field rows and avatar rows for repeated entries */
        groups?: SummaryGroup[];

        /** Whether show additional section with Onfido terms etc. */
        showOnfidoLinks: boolean;

        /** The title of the Onfido section */
        onfidoLinksTitle?: string;

        isLoading?: boolean;

        /** The error message to display */
        error?: string;

        /** FullStory class of `error` and of the rows' errors, for an error that repeats personal data. Readable by default, since most errors are text we write. */
        errorFSClass?: FSClass;

        /** Shows "Please fix the errors in the form before continuing" above Confirm, for rows whose answers need fixing before Confirm can send them */
        isFixErrorsAlertVisible?: boolean;

        /** Called when the "fix the errors" link in the alert is pressed */
        onFixTheErrorsLinkPressed?: () => void;

        shouldApplySafeAreaPaddingBottom?: boolean;

        /** Whether screen readers treat the page title as a heading */
        shouldMarkTitleAsHeading?: boolean;

        /** Whether screen readers hear that Confirm is in progress, and hear the error after each Confirm press */
        shouldAnnounceSubmitState?: boolean;

        /** Drawn between the rows and Confirm, such as a terms checkbox the user ticks before confirming */
        children?: ReactNode;

        /** Keeps Confirm enabled offline, for a step whose `onNext` explains offline why it cannot go on. Off by default, so Confirm waits for a connection. */
        isConfirmEnabledWhenOffline?: boolean;
    };

function ConfirmationStep({
    pageTitle,
    pageSubtitle,
    summaryItems = [],
    groups = [],
    showOnfidoLinks,
    onfidoLinksTitle,
    isLoading,
    error,
    errorFSClass,
    isFixErrorsAlertVisible = false,
    onFixTheErrorsLinkPressed,
    onNext,
    shouldApplySafeAreaPaddingBottom = true,
    shouldMarkTitleAsHeading = false,
    shouldAnnounceSubmitState = false,
    forwardedFSClass = CONST.FULLSTORY.CLASS.MASK,
    children,
    isConfirmEnabledWhenOffline = false,
}: ConfirmationStepProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const ConfirmButton = isConfirmEnabledWhenOffline ? Button : ButtonDisabledWhenOffline;
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});

    const {paddingBottom: safeAreaInsetPaddingBottom} = useSafeAreaPaddings();
    const [wasLoading, setWasLoading] = useState(!!isLoading);
    const [finishedSubmitCount, setFinishedSubmitCount] = useState(0);
    if (shouldAnnounceSubmitState && wasLoading !== !!isLoading) {
        setWasLoading(!!isLoading);
        if (!isLoading) {
            setFinishedSubmitCount((count) => count + 1);
        }
    }

    // VoiceOver ignores the error's live region, and a repeated error leaves the page unchanged, so each submission that ends in an error announces it
    useAccessibilityAnnouncement(error, shouldAnnounceSubmitState && !!error, {
        shouldAnnounceOnNative: true,
        shouldAnnounceOnWeb: finishedSubmitCount > 1,
        announcementKey: finishedSubmitCount,
    });

    const renderRow = (row: SummaryGroupRow) => {
        if ('kind' in row && row.kind === 'label') {
            return (
                <Text
                    key={row.id}
                    style={[styles.textLabelSupporting, styles.ph5, styles.mt3, styles.mb1]}
                    accessibilityRole={CONST.ROLE.HEADER}
                    aria-level={4}
                >
                    {row.title}
                </Text>
            );
        }
        if ('kind' in row && row.kind === 'error') {
            return (
                <DotIndicatorMessage
                    key={row.id}
                    style={[styles.ph5, styles.mt2]}
                    type="error"
                    messages={{error: row.title}}
                />
            );
        }
        if ('kind' in row) {
            return (
                <MenuItemAvatarNavigation
                    key={row.id}
                    sentryLabel={CONST.SENTRY_LABEL.CONFIRMATION_STEP.EDIT}
                    testID={row.id}
                    title={row.title}
                    description={row.description}
                    accountID={CONST.DEFAULT_NUMBER_ID}
                    avatarSource={row.avatarSource}
                    onPress={row.onPress}
                    forwardedFSClass={forwardedFSClass}
                />
            );
        }
        const {id, description, title, shouldShowRightIcon, onPress, interactive, disabled, brickRoadIndicator, errorText, testID, accessibilityLabel} = row;
        return (
            <MenuItem.Root
                key={id}
                testID={testID ?? id}
                onPress={interactive !== false ? callIfAuthenticated(onPress, session) : undefined}
                isDisabled={disabled}
                sentryLabel={CONST.SENTRY_LABEL.CONFIRMATION_STEP.EDIT}
                accessibilityLabel={accessibilityLabel}
            >
                <MenuItemField.Row
                    name={description}
                    value={title}
                    forwardedFSClass={forwardedFSClass}
                >
                    {!!brickRoadIndicator && <MenuItem.BrickRoadIndicator status={brickRoadIndicator} />}
                    {shouldShowRightIcon && <MenuItem.Chevron />}
                </MenuItemField.Row>
                {!!errorText && (
                    <MenuItem.HelpText
                        message={errorText}
                        isError
                        forwardedFSClass={errorFSClass}
                    />
                )}
            </MenuItem.Root>
        );
    };

    return (
        <ScrollView
            style={styles.flex1}
            contentContainerStyle={[styles.flexGrow1, shouldApplySafeAreaPaddingBottom && {paddingBottom: safeAreaInsetPaddingBottom + styles.pb5.paddingBottom}]}
        >
            <Text
                style={[styles.textHeadlineLineHeightXXL, styles.ph5, styles.mb3]}
                accessibilityRole={shouldMarkTitleAsHeading ? CONST.ROLE.HEADER : undefined}
                aria-level={shouldMarkTitleAsHeading ? 2 : undefined}
            >
                {pageTitle}
            </Text>
            {!!pageSubtitle && <Text style={[styles.textSupporting, styles.ph5, styles.mb5]}>{pageSubtitle}</Text>}
            {summaryItems.map(renderRow)}

            {groups.map((group, index) => (
                <View key={group.id}>
                    {index > 0 && <View style={[styles.mh5, styles.mt3, styles.borderBottom]} />}
                    {!!group.name && (
                        <Text
                            style={[styles.textNormalThemeText, styles.textLineHeightNormal, styles.textStrong, styles.ph5, styles.mt4, styles.mb1]}
                            accessibilityRole={CONST.ROLE.HEADER}
                            aria-level={3}
                        >
                            {group.name}
                        </Text>
                    )}
                    {group.rows.map(renderRow)}
                </View>
            ))}

            {showOnfidoLinks && (
                <View style={[styles.renderHTML, styles.ph5, styles.mt3]}>
                    <RenderHTML html={translate('onfidoStep.onfidoLinks', onfidoLinksTitle ?? '')} />
                </View>
            )}

            {!!children && <View style={[styles.ph5, styles.mt3]}>{children}</View>}

            <View style={[styles.ph5, styles.mt5, styles.flexGrow1, styles.justifyContentEnd]}>
                {!!error && error.length > 0 && (
                    <DotIndicatorMessage
                        textStyles={[styles.formError]}
                        type="error"
                        messages={{
                            error: errorFSClass ? (
                                <Text
                                    fsClass={errorFSClass}
                                    accessibilityLabel=""
                                >
                                    {error}
                                </Text>
                            ) : (
                                error
                            ),
                        }}
                    />
                )}
                <FormAlertWrapper
                    isAlertVisible={isFixErrorsAlertVisible}
                    onFixTheErrorsLinkPressed={onFixTheErrorsLinkPressed}
                >
                    {() => (
                        <ConfirmButton
                            variant={CONST.BUTTON_VARIANT.SUCCESS}
                            size={CONST.BUTTON_SIZE.LARGE}
                            isLoading={isLoading}
                            accessibilityState={shouldAnnounceSubmitState ? {busy: !!isLoading} : undefined}
                            style={[styles.w100]}
                            onPress={onNext}
                            sentryLabel={CONST.SENTRY_LABEL.CONFIRMATION_STEP.CONFIRM}
                        >
                            <Button.Text>{translate('common.confirm')}</Button.Text>
                        </ConfirmButton>
                    )}
                </FormAlertWrapper>
            </View>
        </ScrollView>
    );
}

export default ConfirmationStep;
export type {SummaryGroup, SummaryGroupRow};
