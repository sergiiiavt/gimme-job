# AI models, reasoning effort and subscription usage

**Reference checked: 29 November 2026.** Model choices, effort controls and allowance rules depend on the product and plan. The comparison above uses personal meter readings. It does not connect to an AI account or run paid benchmark tasks.

## Model and effort choices

Model capability and reasoning effort are separate choices. A stronger model at a lower effort can be a useful alternative to a smaller model thinking longer. Equal effort labels do not establish equal computation across providers or versions.

These are editorial starting points for QA work, not measured usage rankings:

| Work | GPT starting point | Claude starting point |
| --- | --- | --- |
| Writing and routine QA | GPT-6.2 Sol, Medium | Sonnet 5.5, Low or Medium |
| Harder coding and review | GPT-6.2 Sol, High | Sonnet 5.5, High |
| Complex investigation and judgment | GPT-6.2 Astra, Medium | Opus 5.5, Medium |
| Difficult extended work | Compare higher effort against the starting point | Compare higher effort against the starting point |

OpenAI's [model-selection guide](https://learn.chatgpt.com/docs/model-selection) describes Sol for everyday work and Astra for complex projects. Anthropic's [effort controls](https://support.claude.com/en/articles/8664678-change-the-model-effort-and-thinking-settings) describe the available levels. Availability in an API is not proof that the same setting exists in a subscription app. Ultra can involve subagents; speed modes are another setting entirely.

## What the percentage measures

Allowance percentage describes a particular account's budget over a particular period. It is different from context-window fullness, elapsed time, a share of historical activity, or an API bill. Moving from 20% used to 26% used consumes **6 percentage points**, not 6% of the remaining allowance.

A five-hour reading and a weekly reading have different denominators. One cannot be calculated from the other. A task can affect both. The comparison keeps each window, plan, product and speed separate. It includes Chat as a separate product because Chat and Work expose different controls. Only settings and meters actually present in the account apply.

## Usage per completed task

A useful comparison holds task scope and the definition of completion constant. A short rewrite, a PR review and a bug fix with passing tests are different workloads. Even two bug fixes can differ substantially in repository size, investigation and retries.

For a batch, observed allowance per completed task is:

`(used after − used before) / number of completed tasks`

The calculator divides total observed movement by total completions across matching batches. Failed attempts remain in that total consumption. A batch with no completed work can therefore increase the cost of successful work. If no work completes, no completed-task rate is reported. This avoids rewarding a model merely for stopping early.

## Historical measured examples

[Codex Usage](https://www.codexusage.dev/research) reports September 2026 Plus/Codex measurements at Medium effort. Four TypeScript modules moved the five-hour meter by 2 points for GPT-5.6 Sol and 4 for GPT-6 Astra; all 112 tests passed. A different Next.js task moved it by 3 and 6 points. Each condition ran once. Those are historical observations, not GPT-6.2 forecasts.

Luna showed no detectable movement at the meter's whole-point resolution. That does not mean zero consumption. The feature grader included heuristic checks, so its results do not establish a general quality ranking. The interactive historical table remains separate from personal calculations.

## Personal calibration and uncertainty

A measurement records the model, effort, plan, product, speed, allowance window, task category and date. Before/after readings cover one batch with no other account activity and no reset. Delayed meter updates can distort short intervals. A decreasing reading is rejected because a reset or adjustment breaks the comparison.

The calculator accepts whole-point readings and allows roughly **±1 point per batch** for rounding. For several batches it adds these possible rounding errors conservatively before dividing by completions. These bounds describe display uncertainty, not statistical confidence or future task variability. A zero aggregate movement cannot identify a usable consumption rate. Larger batches can make small tasks measurable.

For example, 30 points consumed across 10 completed comparable tasks gives about 3 points per task. With 60% remaining, the arithmetic suggests about 20 similar tasks. This is an illustrative calculation, not a current model benchmark. Changes in task difficulty, context or provider accounting can invalidate the projection.

## Existing tools and changing limits

[CodexBar](https://github.com/steipete/CodexBar) records allowance snapshots. [Codexometer](https://github.com/merefield/codexometer) uses observed quota movement for local estimates and explicitly labels attribution limitations. Neither turns an API price into a universal subscription percentage.

OpenAI has [announced shared ChatGPT/Codex allowance changes starting in December 2026](https://help.openai.com/en/articles/20001625-understanding-chatgpt-and-codex-usage-limits), with some accounts seeing changes earlier. Measurement dates and account-specific calibration therefore matter. Current-model percentages are left unfilled until personal observations exist; older measurements are not transferred to newer versions.

Observations stay in this browser, with at most 100 retained. No prompts, documents, credentials or live account allowance are collected. Deleting an old observation removes it from subsequent calculations. Estimates can be rebuilt after a workload or accounting change by clearing the old observations.

For source checking and human review of the resulting work, see [Using AI reliably at work](/learn/llm?topic=using-ai-reliably). For agent execution and verification, see [AI coding agents in QA work](/learn/agentic?topic=coding-agents-for-qa).
