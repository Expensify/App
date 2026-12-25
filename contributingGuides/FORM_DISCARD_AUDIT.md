# Forms that lose unsaved changes

This is the form audit for [issue #106066](https://github.com/Expensify/App/issues/106066). It lists the forms that already ask before discarding unsaved changes and the ones that still need it.

## Forms with the prompt

- Home address, including address search and the country and state pickers
- Private details and its security code step, also when that step is opened by a link
- Adding a personal bank account manually, from the Wallet or from its own link
- Editing the details of an existing personal bank account
- Workspace description
- Category creation, from the workspace and from the quick Settings entry

They use the flow protection added in [#106977](https://github.com/Expensify/App/pull/106977). In a flow with several steps, the first step that is open guards the whole flow, so:

- Moving between steps doesn't ask. Only leaving the flow does.
- The prompt still shows while a submit is pending or after it fails.
- Leaving the flow clears its drafts, even when there was nothing to confirm.
- Going back to the bank account confirmation from a step opened there drops the edit that wasn't confirmed.
- Bank account edits are compared with the values from when the flow opened, because submitting overwrites the saved account before the request succeeds.

Creating an expense is covered by [issue #104579](https://github.com/Expensify/App/issues/104579).

## Other forms

These come from reading the code, not from testing each form in the app. A saved draft or a Save button isn't enough to tell whether input survives, so check how the page opens and closes before changing it.

| Form | What happens when leaving | Next step |
|---|---|---|
| Profile display name | Edits are lost. [The draft isn't saved](https://github.com/Expensify/App/blob/76a83b96be047b919ef886dff7d94ac9b65586e8/src/pages/settings/Profile/DisplayNamePage.tsx#L58-L104) | Add the prompt |
| Custom status | Edits are lost. [The draft is cleared on unmount](https://github.com/Expensify/App/blob/76a83b96be047b919ef886dff7d94ac9b65586e8/src/pages/settings/Profile/CustomStatus/StatusPage.tsx#L89-L126) | Add one prompt for text, emoji and expiry |
| Profile AI prompt | Edits are lost. [It has its own editor and Save button](https://github.com/Expensify/App/blob/76a83b96be047b919ef886dff7d94ac9b65586e8/src/pages/settings/Profile/AgentAIPromptSection.tsx#L165-L201) | Add the prompt on the page, since it doesn't use `FormProvider` |
| Agent instructions | Edits are lost. [The text is only kept in the page](https://github.com/Expensify/App/blob/76a83b96be047b919ef886dff7d94ac9b65586e8/src/pages/settings/Agents/Fields/DynamicEditPromptPage.tsx#L102-L160) | Add the prompt. Worth doing first, because these texts are long |
| Workspace name | Edits are lost. [The draft isn't saved](https://github.com/Expensify/App/blob/76a83b96be047b919ef886dff7d94ac9b65586e8/src/pages/workspace/WorkspaceNamePage.tsx#L36-L97) | Add the prompt |
| Tag creation | The name is lost. [It is only kept in the page](https://github.com/Expensify/App/blob/76a83b96be047b919ef886dff7d94ac9b65586e8/src/pages/workspace/tags/WorkspaceCreateTagPage.tsx#L88-L146) | Add the prompt |
| Distance rate creation | Edits are lost. [The draft isn't saved](https://github.com/Expensify/App/blob/76a83b96be047b919ef886dff7d94ac9b65586e8/src/pages/workspace/distanceRates/CreateDistanceRatePage.tsx#L126-L160) | Add the prompt when opened from the workspace, and check the expense entry separately |
| Report and invoice field creation | Edits are lost. [Add resets the draft](https://github.com/Expensify/App/blob/76a83b96be047b919ef886dff7d94ac9b65586e8/src/pages/workspace/fields/WorkspaceFieldsSection.tsx#L275-L280) ([what it resets](https://github.com/Expensify/App/blob/76a83b96be047b919ef886dff7d94ac9b65586e8/src/libs/actions/Policy/ReportField.ts#L127-L132)) | Add the prompt, or keep the draft when the form is reopened |
| Tax creation | Edits are lost. [The draft is cleared on unmount](https://github.com/Expensify/App/blob/76a83b96be047b919ef886dff7d94ac9b65586e8/src/pages/workspace/taxes/WorkspaceCreateTaxPage.tsx#L40-L70) | Add the prompt and clear the draft only after Discard |
| Vacation delegate | Edits are lost. [Back clears the draft](https://github.com/Expensify/App/blob/76a83b96be047b919ef886dff7d94ac9b65586e8/src/pages/settings/Profile/CustomStatus/VacationDelegateFormPage.tsx#L26-L34) | Add one prompt for the delegate and the dates |
| Personal expense rules | Edits are lost. [The form is cleared on unmount](https://github.com/Expensify/App/blob/76a83b96be047b919ef886dff7d94ac9b65586e8/src/pages/settings/Rules/RulePageBase.tsx#L93-L101) | Add the prompt |
| Theme, language and pronouns | The choice is lost, because it only applies on Save: [theme](https://github.com/Expensify/App/blob/76a83b96be047b919ef886dff7d94ac9b65586e8/src/pages/settings/Preferences/ThemePage.tsx#L42-L65), [language](https://github.com/Expensify/App/blob/76a83b96be047b919ef886dff7d94ac9b65586e8/src/pages/settings/Preferences/LanguagePage.tsx#L26-L66), [pronouns](https://github.com/Expensify/App/blob/76a83b96be047b919ef886dff7d94ac9b65586e8/src/pages/settings/Profile/PronounsPage.tsx#L79-L91) | Add the prompt |
| Sage Intacct credentials | Edits are lost. [The draft isn't saved](https://github.com/Expensify/App/blob/76a83b96be047b919ef886dff7d94ac9b65586e8/src/pages/workspace/accounting/intacct/EnterSageIntacctCredentialsPage.tsx#L57-L90) | Add the prompt. Don't save a draft, since it has a password |
| Newsletter and mute switches | Nothing is lost. [Each change is saved right away](https://github.com/Expensify/App/blob/76a83b96be047b919ef886dff7d94ac9b65586e8/src/pages/settings/Preferences/PreferencesPage.tsx#L103-L125) | No prompt needed |
| Expensify code | Nothing is lost. [The draft is saved](https://github.com/Expensify/App/blob/76a83b96be047b919ef886dff7d94ac9b65586e8/src/pages/settings/Subscription/ExpensifyCodePage/index.tsx#L50-L103) and [opening the page keeps it](https://github.com/Expensify/App/blob/76a83b96be047b919ef886dff7d94ac9b65586e8/src/pages/settings/Subscription/SubscriptionSettings/index.tsx#L144) | No prompt needed. Check what happens after a failed submit |
| Private notes | Usually nothing is lost. [Each report keeps its own draft](https://github.com/Expensify/App/blob/76a83b96be047b919ef886dff7d94ac9b65586e8/src/pages/PrivateNotes/PrivateNotesEditPage.tsx#L67-L105) | Check notes cleared to empty, and leaving before the draft is saved |
| Forms built with `DynamicForm` | Depends on the field. [Sensitive answers are only kept in memory](https://github.com/Expensify/App/blob/76a83b96be047b919ef886dff7d94ac9b65586e8/src/components/DynamicForm/index.tsx#L217-L243) | Check each flow that uses it |

Forms that aren't listed here haven't been checked yet.
