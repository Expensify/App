---
title: Use AI Insight Cards and Explain
description: Learn how AI insight cards highlight spending, compliance, and workflow patterns in Insights and how to discuss a card or chart with Concierge.
keywords: [AI insight cards, Insights, Explain, Concierge, spending spikes, compliance signals, efficiency signals, workflow delays, expense history, missing insight cards]
internalScope: Audience is members who can access Insights. Covers Spend, Compliance, and Efficiency insight cards, their data and history requirements, and starting a Concierge conversation with Explain. Does not cover detailed chart calculations or shared filtering instructions.
contentType: task
platform: new-expensify
order: 7
---

# Use AI Insight Cards and Explain

AI insight cards highlight patterns worth reviewing on the **Spend**, **Compliance**, and **Efficiency** dashboards in **Insights**. Select **Explain** on a card, or the **Explain** icon on a chart, to discuss its data with Concierge.

## How AI insight cards highlight patterns in your data

Rules identify patterns in your own data. Spend and Compliance findings are turned into short summaries with AI; Efficiency cards use data-based wording for measured workflow patterns. Each card shows a statistic and a summary of the finding.

The findings depend on the dashboard:

- **Spend:** Spending spikes, trends, and concentrations across periods, merchants, categories, and spenders.
- **Compliance:** Changes in recorded violations and concentrations by violation type, submitter, or approver. These cards can use both submission and approval data, independently of an individual chart's **Violations by** selection.
- **Efficiency:** Faster or slower processing than historical averages, improving or worsening workflow times, and unusually fast or slow periods.

Spend and Compliance cards need about a month of relevant, accessible expense history to establish a baseline. Compliance history must include recorded submission or approval violations. Efficiency cards instead need enough comparable report-workflow history; they don't use a fixed one-month requirement.

Having enough history doesn't guarantee a card will appear: a pattern must also meet the detection rules. Charts can appear as soon as matching data is available, without AI cards.

## How to use AI insight cards in Insights

1. In the navigation tabs (on the left on web, on the bottom on mobile), select **Insights**.
2. Select **Spend**, **Compliance**, or **Efficiency**. Compliance and Efficiency require workspace admin or auditor access; Compliance charts also require a Control workspace.
3. Adjust **Date**, **Workspace**, and **Group currency** to choose the data to review.
4. Review the cards above the charts. On mobile, swipe across the row to see more cards.
5. Select **Explain** on a card to ask Concierge about that finding.

Cards may take time to load after the charts appear. Changing the selected data or the time grouping can change which cards appear.

For shared filter instructions, [learn how to use Insights](/articles/new-expensify/insights/How-to-Use-Insights).

## How to use Explain on an Insights chart

1. In **Insights**, find the chart you want to discuss.
2. Select the **Explain** icon in the chart header.
3. Review the automatically sent question in Concierge, then ask follow-up questions.

**Explain** opens a new Concierge conversation about the selected card or chart, with your dashboard, date, workspace, and group currency included as context. For a Compliance chart, the submission or approval selection is also included. On web with a wide layout, the conversation opens in a side panel. On mobile, it opens as a full-screen conversation.

# FAQ

## Why don't I see AI insight cards?

Check your workspace access and selected data. Spend and Compliance cards need about a month of relevant expense history. Efficiency cards need comparable workflow history and a date range ending before today (UTC). Cards also need a qualifying pattern and may still be loading. Seeing charts without cards doesn't mean your data is missing.

## Is the AI making up the insight cards?

Rules detect findings in your own expense or report data. Cards summarize those findings; they don't establish why a pattern occurred. Use **Explain** to discuss a finding with Concierge and review the relevant records before acting on it.

## Does Explain include every chart setting?

The selected date, workspace, and group currency are included. **Compare** and the chart's **Group by** selection aren't passed as separate settings. Mention those settings in your follow-up question if they're important to your analysis.
