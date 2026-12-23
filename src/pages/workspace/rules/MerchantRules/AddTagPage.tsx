import RuleSelectionBase from '@components/Rule/RuleSelectionBase';

import useOnyx from '@hooks/useOnyx';

import {updateDraftMerchantRule} from '@libs/actions/User';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {getCleanedTagName, getTagLists, matchesParentTagPath} from '@libs/PolicyUtils';
import {trimTag} from '@libs/TagUtils';
import {getTagArrayFromName} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {PolicyTagLists} from '@src/types/onyx';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import type {ValueOf} from 'type-fest';

import React from 'react';

import useMerchantRuleRoute from './useMerchantRuleRoute';

type AddTagPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.RULES_MERCHANT_TAG | typeof SCREENS.WORKSPACE.DYNAMIC_RULES_MERCHANT_TAG>;

function AddTagPage({route}: AddTagPageProps) {
    const {policyID, ruleID, orderWeight: orderWeightParam} = route.params;
    // Dynamic routes hand their path params over as strings, so the tag list lookup below would miss without this.
    const orderWeight = Number(orderWeightParam);
    const {backToRoute} = useMerchantRuleRoute(DYNAMIC_ROUTES.RULES_MERCHANT_TAG_FROM_EXPENSE.path, policyID, ruleID);

    const [form] = useOnyx(ONYXKEYS.FORMS.MERCHANT_RULE_FORM);
    const [policyTags = getEmptyArray<ValueOf<PolicyTagLists>>()] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`, {selector: getTagLists});
    const hasDependentTags = policyTags.some((tagList) => Object.values(tagList.tags ?? {}).some((tag) => !!tag.rules?.parentTagsFilter || !!tag.parentTagsFilter));
    const tagList = policyTags.find((item) => item.orderWeight === orderWeight);
    const formTags = getTagArrayFromName(form?.tag ?? '');
    const formTag = formTags.at(orderWeight);
    const parentTagPath = formTags.slice(0, orderWeight).join(':');

    const tags: Array<{
        name: string;
        value: string;
    }> = [];
    for (const tag of Object.values(tagList?.tags ?? {})) {
        // The rule keeps its own tag even once disabled, but not one being deleted, matching the rule page's tag row.
        if (tag.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            continue;
        }
        if (tag.name !== formTag && !tag.enabled) {
            continue;
        }
        if (!matchesParentTagPath(tag, parentTagPath)) {
            continue;
        }
        tags.push({
            name: getCleanedTagName(tag.name),
            value: tag.name,
        });
    }
    const tagItems = tags;

    // A deleted tag stays on the rule but is hidden, matching the Rules table, so only a level with no list at all
    // falls back to the saved value.
    const selectedTagItem = !tagList && formTag ? {name: getCleanedTagName(formTag), value: formTag} : tagItems.find(({value}) => value === formTag);

    const onSave = (value?: string) => {
        const newTags = [...formTags];
        // Without its list, a level's dependent tags are unknown, so clearing it clears the levels below too.
        if (hasDependentTags || !tagList) {
            newTags.splice(orderWeight, newTags.length - orderWeight, value ?? '');
        } else {
            newTags[orderWeight] = value ?? '';
        }
        updateDraftMerchantRule({tag: trimTag(newTags.join(':'))});
    };

    return (
        <RuleSelectionBase
            titleKey="common.tag"
            title={tagList?.name}
            testID="AddTagPage"
            onBack={() => Navigation.goBack(backToRoute)}
        >
            <RuleSelectionBase.Picker
                selectedItem={selectedTagItem}
                items={tagItems}
                onSave={onSave}
                backToRoute={backToRoute}
            />
        </RuleSelectionBase>
    );
}

export default AddTagPage;
