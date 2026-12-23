import FormAlertWithSubmitButton from '@components/FormAlertWithSubmitButton';
import Header from '@components/Header';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import FieldRequirementSettingRow from '@components/RequireFieldsRules/FieldRequirementSettingRow';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useCategoryRuleCreateBackPath from '@hooks/useCategoryRuleCreateBackPath';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import usePolicyData from '@hooks/usePolicyData';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import useReviewWorkspaceSettingsTaskCompletion from '@hooks/useReviewWorkspaceSettingsTaskCompletion';
import useRulesPrefetch from '@hooks/useRulesPrefetch';
import useThemeStyles from '@hooks/useThemeStyles';

import {openPolicyCategoriesPage} from '@libs/actions/Policy/Category';
import Tab from '@libs/actions/Tab';
import {clearDraftRequireFieldsRule, setDraftRequireFieldsRule, updateDraftRequireFieldsRule} from '@libs/actions/User';
import {getDecodedCategoryName} from '@libs/CategoryUtils';
import Navigation from '@libs/Navigation/Navigation';
import {isAttendeeTrackingEnabled} from '@libs/PolicyUtils';
import {getCategoryNamesWithRequireFieldRules, getCategoryRequireFieldRules} from '@libs/RequireFieldRuleUtils';
import {
    deleteRequireFieldsRule,
    getActiveFieldRequirementsDirection,
    getEffectiveRequireFieldsRuleForm,
    getRequireFieldsDisplayedSetting,
    getRequireFieldsFieldClearKeys,
    getRequireFieldsDraftFromGeneratedValues,
    getRequireFieldsFieldSettingUpdate,
    REQUIRE_FIELDS_SETTING_FIELD_KEYS,
    getRequireFieldsCategoryFromRules,
    getRequireFieldsFormFromCategory,
    getRequireFieldsPendingActionForCategory,
    getRequireFieldsRuleValidationError,
    hasRequireFieldsRuleChanges,
    saveRequireFieldsRule,
} from '@libs/RequireFieldsRulesUtils';
import type {FieldRequirementsDirection} from '@libs/RequireFieldsRulesUtils';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';
import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import DescribeRuleButton from '@pages/workspace/rules/DescribeRuleButton';
import useRuleDeleteHeaderProps from '@pages/workspace/rules/useRuleDeleteHeaderProps';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES, getRequireFieldsRuleCategoryRoute, getWorkspaceCategorySettingsRoute} from '@src/ROUTES';
import type {RequireFieldsRuleForm, RequireFieldsRuleSettingFieldKey} from '@src/types/form/RequireFieldsRuleForm';
import INPUT_IDS from '@src/types/form/RequireFieldsRuleForm';
import type {GeneratedRuleValues} from '@src/types/onyx/GeneratedRule';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import {useFocusEffect} from '@react-navigation/native';
import {authTokenTypeSelector} from '@selectors/Session';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {View} from 'react-native';

/** Returns the setting fields that have a value in the given form values */
function getDefinedSettingFieldKeys(values: Partial<RequireFieldsRuleForm> | undefined) {
    return REQUIRE_FIELDS_SETTING_FIELD_KEYS.filter((fieldKey) => values?.[fieldKey] !== undefined);
}

type RequireFieldsRulePageBaseProps = {
    policyID: string;
    categoryName?: string;
    /** Pre-scopes the category when creating a rule (e.g. from the category details RHP). */
    initialCategoryName?: string;
    /** When true, the category field is non-interactive (category-scoped create/edit). */
    isCategoryLocked?: boolean;
    testID: string;
};

function RequireFieldsRulePageBase({policyID, categoryName, initialCategoryName, isCategoryLocked: isCategoryLockedProp, testID}: RequireFieldsRulePageBaseProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const policyData = usePolicyData(policyID);
    const getReviewWorkspaceSettingsTaskCompletion = useReviewWorkspaceSettingsTaskCompletion();
    const {policy} = policyData;
    const {canWrite: canWriteRules} = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.RULES);
    const isAttendeeFieldApplicable = isAttendeeTrackingEnabled(policy);
    const icons = useMemoizedLazyExpensifyIcons(['Folder']);
    const isEditing = !!categoryName;
    const isCategoryLocked = isCategoryLockedProp ?? !!initialCategoryName;
    const shouldShowDescribeRule = !isEditing && !isCategoryLocked;
    const canEditCategory = canWriteRules && !isCategoryLocked;
    const categorySettingsBackPath = useCategoryRuleCreateBackPath(DYNAMIC_ROUTES.WORKSPACE_CATEGORY_RULES_REQUIRE_FIELDS_NEW.path);

    const [form] = useOnyx(ONYXKEYS.FORMS.REQUIRE_FIELDS_RULE_FORM);
    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [shouldShowError, setShouldShowError] = useState(false);
    const [touchedFields, setTouchedFields] = useState<Set<RequireFieldsRuleSettingFieldKey>>(() => new Set());
    // Edit-only: fields the user deselected that still have an active category override to remove on save.
    const [clearedFields, setClearedFields] = useState<Set<RequireFieldsRuleSettingFieldKey>>(() => new Set());
    // Fields the user toggled directly — category reassignment marks touchedFields for save/display
    // without meaning the user caused coupling, so tooltips key off this set instead.
    const [couplingInteractionFields, setCouplingInteractionFields] = useState<Set<RequireFieldsRuleSettingFieldKey>>(() => new Set());
    const [generatedCategoryName, setGeneratedCategoryName] = useState<string>();
    const initializedDraftForRuleKeyRef = useRef<string | null>(null);

    // This route is deep linkable, so nothing else on the way in fetches the rules the delete button and the
    // described rule's category both read.
    useRulesPrefetch(policyID);
    const categoryNamesWithRules = getCategoryNamesWithRequireFieldRules(rules, policyID);

    // The tab lists what the rules say, so the editor opens on them too rather than on the category object, which a
    // backfilled requirement need not be mirrored onto.
    const getCategoryFromRules = (name: string | undefined) =>
        name ? getRequireFieldsCategoryFromRules(policyCategories?.[name], getCategoryRequireFieldRules(rules, policyID, name, false)) : undefined;

    const routeCategory = categoryName ? policyCategories?.[categoryName] : undefined;
    const category = getCategoryFromRules(categoryName);
    const selectedCategoryName = form?.[INPUT_IDS.CATEGORY];
    const selectedCategory = getCategoryFromRules(selectedCategoryName);
    const effectiveForm = form && selectedCategory ? getEffectiveRequireFieldsRuleForm(selectedCategory, form) : form;
    const categoryDisplayName = selectedCategoryName ? getDecodedCategoryName(selectedCategoryName) : undefined;
    const activeRuleKey = isEditing && categoryName ? categoryName : ROUTES.NEW;
    const [selectionStateForRuleKey, setSelectionStateForRuleKey] = useState(activeRuleKey);
    const [selectionCategoryName, setSelectionCategoryName] = useState(selectedCategoryName);

    if (selectionStateForRuleKey !== activeRuleKey) {
        setSelectionStateForRuleKey(activeRuleKey);
        setTouchedFields(new Set());
        setClearedFields(new Set());
        setCouplingInteractionFields(new Set());
        setSelectionCategoryName(selectedCategoryName);
    } else if (selectionCategoryName !== selectedCategoryName) {
        const previousCategoryName = selectionCategoryName;
        const isGeneratedCategory = selectedCategoryName === generatedCategoryName;
        const didChangeSelectedCategory = previousCategoryName !== undefined && selectedCategoryName !== undefined && !isGeneratedCategory;
        setSelectionCategoryName(selectedCategoryName);
        setGeneratedCategoryName(undefined);

        if (didChangeSelectedCategory) {
            const previousCategory = getCategoryFromRules(previousCategoryName);
            const previousEffectiveForm = form && previousCategory ? getEffectiveRequireFieldsRuleForm(previousCategory, form) : form;
            const preservedSettings: Partial<RequireFieldsRuleForm> = {};
            const nextTouchedFields = new Set<RequireFieldsRuleSettingFieldKey>();

            // Preserve whatever is currently shown (edit often displays category overrides
            // without those fields being in touchedFields yet).
            for (const fieldKey of REQUIRE_FIELDS_SETTING_FIELD_KEYS) {
                const displayedSetting = getRequireFieldsDisplayedSetting({
                    fieldKey,
                    category: previousCategory,
                    effectiveForm: previousEffectiveForm,
                    rawForm: form,
                    originalCategoryName: isEditing ? categoryName : undefined,
                    touchedFields,
                    clearedFields,
                    isEditing,
                });

                if (displayedSetting === undefined) {
                    continue;
                }

                preservedSettings[fieldKey] = displayedSetting;
                nextTouchedFields.add(fieldKey);
            }

            setClearedFields(new Set());
            setTouchedFields(nextTouchedFields);
            // Preserved fields are not a user-caused coupling — drop any educational tooltip source.
            setCouplingInteractionFields(new Set());

            // Replace the draft with only preserved settings so unset fields stay unset.
            if (selectedCategoryName) {
                setDraftRequireFieldsRule({
                    [INPUT_IDS.CATEGORY]: selectedCategoryName,
                    ...preservedSettings,
                });
            }
        }
    }

    // Remount after a category change loses local touched state — rebuild it from the draft.
    if (isEditing && categoryName && selectedCategoryName && selectedCategoryName !== categoryName && form) {
        const draftSettingKeys = getDefinedSettingFieldKeys(form);
        if (draftSettingKeys.some((fieldKey) => !touchedFields.has(fieldKey))) {
            setTouchedFields(new Set([...touchedFields, ...draftSettingKeys]));
        }
    }

    // Otherwise cleared only on save, so backing out left the draft for the next rule to inherit.
    useEffect(() => () => clearDraftRequireFieldsRule(), []);

    useEffect(() => {
        if (!isEditing) {
            if (initializedDraftForRuleKeyRef.current !== ROUTES.NEW) {
                initializedDraftForRuleKeyRef.current = ROUTES.NEW;
                if (!isEmptyObject(form)) {
                    // eslint-disable-next-line react-hooks/set-state-in-effect -- Seed local selection state from the seeded draft.
                    setTouchedFields(new Set(getDefinedSettingFieldKeys(form)));
                } else {
                    setDraftRequireFieldsRule(initialCategoryName ? {[INPUT_IDS.CATEGORY]: initialCategoryName} : {});
                }
            }
            return;
        }

        if (!category || !categoryName) {
            return;
        }

        const ruleKey = categoryName;

        if (initializedDraftForRuleKeyRef.current === ruleKey) {
            return;
        }

        // User already reassigned the draft to another category — don't overwrite it.
        if (form?.[INPUT_IDS.CATEGORY] && form[INPUT_IDS.CATEGORY] !== categoryName) {
            initializedDraftForRuleKeyRef.current = ruleKey;
            return;
        }

        // Always reseed from the category so a leftover new-rule draft cannot leave a stale Require/Don't require.
        initializedDraftForRuleKeyRef.current = ruleKey;
        setTouchedFields(new Set());
        setClearedFields(new Set());
        setCouplingInteractionFields(new Set());
        setDraftRequireFieldsRule({
            [INPUT_IDS.CATEGORY]: categoryName,
            ...getRequireFieldsFormFromCategory(category),
        });
    }, [category, categoryName, form, initialCategoryName, isEditing]);

    const fetchPolicyData = () => {
        if (!policy?.areCategoriesEnabled || policyCategories) {
            return;
        }
        openPolicyCategoriesPage(policyID);
    };

    useNetwork({onReconnect: fetchPolicyData});

    useFocusEffect(
        useCallback(() => {
            fetchPolicyData();
        }, [fetchPolicyData]),
    );

    const fieldSettings: Array<{
        key: RequireFieldsRuleSettingFieldKey;
        label: string;
        isVisible: boolean;
    }> = [
        {
            key: INPUT_IDS.DESCRIPTION_SETTING,
            label: translate('common.description'),
            isVisible: true,
        },
        {
            key: INPUT_IDS.ATTENDEES_SETTING,
            label: translate('iou.attendees'),
            isVisible: isAttendeeFieldApplicable,
        },
        {
            key: INPUT_IDS.RECEIPT_SETTING,
            label: translate('common.receipt'),
            isVisible: true,
        },
        {
            key: INPUT_IDS.ITEMIZED_RECEIPT_SETTING,
            label: translate('workspace.rules.requireFieldsRule.itemizedReceipt'),
            isVisible: true,
        },
    ];

    // Prefer the selected category, but fall back to the route category so edit validation
    // still sees areCommentsRequired / receipt overrides if the draft category is briefly missing.
    const categoryForRule = selectedCategory ?? category;

    const errorMessage = getRequireFieldsRuleValidationError(form, categoryForRule, translate, isEditing, touchedFields, clearedFields);

    const getFieldDisplaySetting = (fieldKey: RequireFieldsRuleSettingFieldKey): FieldRequirementsDirection | undefined =>
        getRequireFieldsDisplayedSetting({
            fieldKey,
            category: categoryForRule,
            effectiveForm: form && categoryForRule ? getEffectiveRequireFieldsRuleForm(categoryForRule, form) : effectiveForm,
            rawForm: form,
            originalCategoryName: isEditing ? categoryName : undefined,
            touchedFields,
            clearedFields,
            isEditing,
        });

    const handleSelectFieldSetting = (fieldKey: RequireFieldsRuleSettingFieldKey, setting: FieldRequirementsDirection | undefined) => {
        if (setting === undefined) {
            const keysToClear = getRequireFieldsFieldClearKeys(fieldKey, getFieldDisplaySetting(fieldKey));

            setTouchedFields((previousTouchedFields) => {
                const nextTouchedFields = new Set(previousTouchedFields);
                for (const keyToClear of keysToClear) {
                    nextTouchedFields.delete(keyToClear);
                }
                return nextTouchedFields;
            });
            setCouplingInteractionFields((previousCouplingInteractionFields) => {
                const nextCouplingInteractionFields = new Set(previousCouplingInteractionFields);
                for (const keyToClear of keysToClear) {
                    nextCouplingInteractionFields.delete(keyToClear);
                }
                return nextCouplingInteractionFields;
            });

            if (isEditing) {
                setClearedFields((previousClearedFields) => {
                    const nextClearedFields = new Set(previousClearedFields);
                    for (const keyToClear of keysToClear) {
                        // Only track clears against overrides on the category currently selected in the draft.
                        if (getActiveFieldRequirementsDirection(selectedCategory, keyToClear) !== undefined) {
                            nextClearedFields.add(keyToClear);
                        } else {
                            nextClearedFields.delete(keyToClear);
                        }
                    }
                    return nextClearedFields;
                });
            }

            // Drop deselected values from the draft (needed after category reassignment where
            // display reads explicit draft keys instead of touched state alone).
            if (form) {
                const nextDraft: Partial<RequireFieldsRuleForm> = {
                    [INPUT_IDS.CATEGORY]: form[INPUT_IDS.CATEGORY],
                };
                for (const settingFieldKey of REQUIRE_FIELDS_SETTING_FIELD_KEYS) {
                    if (keysToClear.includes(settingFieldKey) || form[settingFieldKey] === undefined) {
                        continue;
                    }
                    nextDraft[settingFieldKey] = form[settingFieldKey];
                }
                setDraftRequireFieldsRule(nextDraft);
            }

            setShouldShowError(false);
            return;
        }

        const {formUpdate, touchedFieldKeys} = getRequireFieldsFieldSettingUpdate(fieldKey, setting);

        setClearedFields((previousClearedFields) => {
            const nextClearedFields = new Set(previousClearedFields);
            for (const touchedFieldKey of touchedFieldKeys) {
                nextClearedFields.delete(touchedFieldKey);
            }
            return nextClearedFields;
        });
        setTouchedFields((previousTouchedFields) => {
            const nextTouchedFields = new Set(previousTouchedFields);
            for (const touchedFieldKey of touchedFieldKeys) {
                nextTouchedFields.add(touchedFieldKey);
            }
            return nextTouchedFields;
        });
        setCouplingInteractionFields((previousCouplingInteractionFields) => {
            const nextCouplingInteractionFields = new Set(previousCouplingInteractionFields);
            for (const touchedFieldKey of touchedFieldKeys) {
                nextCouplingInteractionFields.add(touchedFieldKey);
            }
            return nextCouplingInteractionFields;
        });
        updateDraftRequireFieldsRule(formUpdate);
        setShouldShowError(false);
    };

    const handleSave = () => {
        if (!form) {
            return;
        }

        const formToSave = getEffectiveRequireFieldsRuleForm(selectedCategory, form);
        const savedCategory = formToSave[INPUT_IDS.CATEGORY];
        const originalCategoryName = categoryName;
        const didChangeCategory = isEditing && !!originalCategoryName && !!savedCategory && savedCategory !== originalCategoryName;

        if (isEditing && !didChangeCategory && !hasRequireFieldsRuleChanges(selectedCategory ?? category, formToSave, touchedFields, clearedFields)) {
            clearDraftRequireFieldsRule();
            Navigation.goBack(initialCategoryName ? (categorySettingsBackPath ?? getWorkspaceCategorySettingsRoute(policyID, initialCategoryName)) : undefined);
            return;
        }

        if (didChangeCategory && originalCategoryName) {
            deleteRequireFieldsRule(policyData, originalCategoryName, isVendorMatchingBetaEnabled, getReviewWorkspaceSettingsTaskCompletion(), rules);
            // Old category is fully removed; clearedFields belonged to that rule, not the new category.
            saveRequireFieldsRule(policyData, formToSave, isVendorMatchingBetaEnabled, touchedFields, undefined, undefined, rules);
        } else {
            saveRequireFieldsRule(policyData, formToSave, isVendorMatchingBetaEnabled, touchedFields, clearedFields, getReviewWorkspaceSettingsTaskCompletion(), rules);
        }

        clearDraftRequireFieldsRule();

        // initialCategoryName is also set when the create screen is editing a category's existing rule, and in that
        // case going back one step would land on the New rule hub instead of the category we came from.
        if (!isEditing || !!initialCategoryName) {
            const savedCategoryName = savedCategory ?? initialCategoryName;
            if (initialCategoryName && savedCategoryName) {
                Navigation.goBack(categorySettingsBackPath ?? getWorkspaceCategorySettingsRoute(policyID, savedCategoryName));
                return;
            }

            Tab.setSelectedTab(CONST.TAB.RULES_TAB_TYPE, CONST.TAB.RULES.REQUIRE_FIELDS);
            Navigation.goBack(ROUTES.WORKSPACE_RULES.getRoute(policyID));
            return;
        }

        Navigation.goBack();
    };

    const handleSubmit = () => {
        if (!canWriteRules) {
            return;
        }

        if (errorMessage) {
            setShouldShowError(true);
            return;
        }

        handleSave();
    };

    // The rule is the set of field requirements on the category, so it only exists once one of them is on, and the
    // category's own pending state is the rule's: while a delete is in flight, deleting again would repeat the writes.
    const isRuleBeingDeleted = !!category && getRequireFieldsPendingActionForCategory(category) === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
    const {deleteIconButtonProps} = useRuleDeleteHeaderProps({
        canDelete: canWriteRules && isEditing && !!categoryName && categoryNamesWithRules.has(categoryName) && !isRuleBeingDeleted,
        onDelete: () => {
            deleteRequireFieldsRule(policyData, categoryName ?? '', isVendorMatchingBetaEnabled, getReviewWorkspaceSettingsTaskCompletion(), rules);
            return true;
        },
        sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RULES.REQUIRE_FIELDS_RULE_DELETE,
        // Category settings opens this rule itself, so going back a screen would land on the New rule hub the user
        // never passed through. Same route the save path picks, for the same reason.
        backTo: initialCategoryName ? (categorySettingsBackPath ?? getWorkspaceCategorySettingsRoute(policyID, initialCategoryName)) : undefined,
    });

    if (isEditing && categoryName && !routeCategory) {
        return <NotFoundPage />;
    }

    if (!isEditing && !!policy && !canWriteRules) {
        return <NotFoundPage />;
    }

    const applyGeneratedRule = (values: GeneratedRuleValues) => {
        const {draft, touchedFieldKeys} = getRequireFieldsDraftFromGeneratedValues(values);
        setDraftRequireFieldsRule(draft);
        setGeneratedCategoryName(values.category);
        setTouchedFields(touchedFieldKeys);
    };

    const footer = canWriteRules ? (
        <FormAlertWithSubmitButton
            buttonText={translate('workspace.rules.requireFieldsRule.saveRule')}
            containerStyles={[styles.m4, styles.mb5, styles.mh5]}
            isAlertVisible={shouldShowError && !!errorMessage}
            message={errorMessage}
            onSubmit={handleSubmit}
            shouldShowLoadingImmediatelyOnPress={false}
            enabledWhenOffline
            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.RULES.REQUIRE_FIELDS_RULE_SAVE}
            buttonStyles={styles.flex1}
            buttonAndFooterContainerStyles={[styles.flexRow, styles.gap2]}
            shouldRenderFooterAboveSubmit
            footerContent={
                shouldShowDescribeRule && (
                    <DescribeRuleButton
                        policyID={policyID}
                        ruleType={CONST.GENERATED_RULE.RULE_TYPE.REQUIRE_FIELDS}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.RULES.REQUIRE_FIELDS_RULE_DESCRIBE}
                        onRuleGenerated={applyGeneratedRule}
                        isCategoryEligible={(generatedCategory) => !categoryNamesWithRules.has(generatedCategory.name)}
                    />
                )
            }
        />
    ) : null;

    const categoryError = canEditCategory && shouldShowError && !form?.[INPUT_IDS.CATEGORY] ? translate('common.error.fieldRequired') : '';

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_RULES_ENABLED}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            policyFeature={CONST.POLICY.POLICY_FEATURE.RULES}
        >
            <ScreenWrapper
                testID={testID}
                offlineIndicatorStyle={styles.mtAuto}
                includeSafeAreaPaddingBottom
            >
                <HeaderWithBackButtonAndTitle title={translate('workspace.rules.requireFieldsRule.title')}>
                    {!!deleteIconButtonProps && <Header.IconButton {...deleteIconButtonProps} />}
                </HeaderWithBackButtonAndTitle>
                <ScrollView contentContainerStyle={[styles.flexGrow1]}>
                    <View style={[styles.ph5, styles.pv3, styles.gap6]}>
                        <Text style={[styles.textNormal, styles.textSupporting]}>{translate('workspace.rules.requireFieldsRule.subtitle')}</Text>
                        <Text style={[styles.textLabel, styles.textStrong, styles.lh16]}>{translate('workspace.rules.merchantRules.ifAnyExpenseMatches')}</Text>
                    </View>
                    <MenuItem.Root
                        onPress={
                            canEditCategory
                                ? callIfAuthenticated(() => Navigation.navigate(getRequireFieldsRuleCategoryRoute(policyID, isEditing ? categoryName : undefined)), session)
                                : undefined
                        }
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.RULES.REQUIRE_FIELDS_RULE_CATEGORY}
                    >
                        <MenuItem.Row>
                            <MenuItem.Leading>
                                <MenuItem.IconNarrow src={icons.Folder} />
                            </MenuItem.Leading>
                            <MenuItemField.Content name={translate('common.category')}>
                                {!!categoryDisplayName && <MenuItem.FieldValue>{categoryDisplayName}</MenuItem.FieldValue>}
                            </MenuItemField.Content>
                            {canEditCategory && (
                                <MenuItem.Trailing>
                                    <MenuItem.Chevron />
                                </MenuItem.Trailing>
                            )}
                        </MenuItem.Row>
                        {!!categoryError && (
                            <MenuItem.HelpText
                                isError
                                message={categoryError}
                            />
                        )}
                    </MenuItem.Root>
                    <View style={[styles.sectionDividerLine, styles.mh5, styles.mv3]} />
                    <View style={[styles.ph5, styles.pv3]}>
                        <Text style={[styles.textLabel, styles.textStrong, styles.lh16]}>{translate('workspace.rules.requireFieldsRule.doTheFollowing')}</Text>
                    </View>
                    {fieldSettings
                        .filter((field) => field.isVisible)
                        .map((field) => (
                            <FieldRequirementSettingRow
                                key={field.key}
                                fieldKey={field.key}
                                label={field.label}
                                setting={getFieldDisplaySetting(field.key)}
                                effectiveForm={effectiveForm}
                                category={selectedCategory}
                                touchedFields={touchedFields}
                                clearedFields={clearedFields}
                                couplingInteractionFields={couplingInteractionFields}
                                isEditing={isEditing}
                                canWriteRules={canWriteRules}
                                onSelectSetting={handleSelectFieldSetting}
                            />
                        ))}
                </ScrollView>
                {footer}
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default RequireFieldsRulePageBase;
