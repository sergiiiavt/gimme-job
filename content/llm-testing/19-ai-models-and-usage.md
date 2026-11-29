# AI models & usage

## Quick comparison

[GPT table](/learn/llm?topic=ai-models-and-usage&section=gpt) · [Claude table](/learn/llm?topic=ai-models-and-usage&section=claude)

**Usage** means estimated consumption of your included plan allowance. Usage labels and task fit are editorial guidance within each provider, not measured percentages or guaranteed results.

**API example** is the price of **10,000 input + 2,000 billable output tokens**, including any billed thinking in that output budget. Standard text rates, no caching, tools or tax. This is a fixed-volume comparison, not a prediction of task cost: higher effort usually uses more tokens. Subscription use draws from your plan allowance instead of charging this amount per message.

## GPT

**ChatGPT Plus: $20/month** when billed monthly. These model names refer to Work, Codex and the API; the regular Chat picker differs. Availability depends on your account.

| Model · effort | Usage | API example* | Good for | Weak at / trade-offs |
| --- | --- | --- | --- | --- |
| GPT-6 Luna · Low | Very low | $0.002 | Extract fields, classify tickets, edit an existing test case with clear rules. | Ambiguous requirements and architecture decisions; needs a narrow, explicit brief. |
| GPT-6.1 Terra · Medium | Low | $0.02 | Read screenshots, navigate apps, explain a visual defect, make focused fixes. | Less suitable than Astra for deep cross-service analysis and large redesigns. |
| GPT-6.2 Sol · Low | Low | $0.04 | Rewrite emails, translate documentation, make small, well-defined code edits. | Limited exploration of hidden causes and conflicting requirements. |
| GPT-6.2 Sol · Medium | Medium | $0.04 | Draft test cases, fix a contained bug, write API tests and review a document. | Complex architecture and subtle failures may need higher effort or Astra. |
| GPT-6.2 Sol · High | High | $0.04 | Review a PR, investigate a failing test, compare implementation approaches. | Slower for routine work; cannot replace missing logs, requirements or test results. |
| GPT-6.2 Sol · Extra High / Max | Very high | $0.04 | Complete a multistep coding task with investigation, implementation and tests. | Expensive in allowance and time for small fixes; longer reasoning can still be wrong. |
| GPT-6.2 Astra · Low | Medium | $0.16 | Review a focused proposal or turn a clear brief into a polished deliverable. | Poor value for extraction, translation and other repetitive, simple work. |
| GPT-6.2 Astra · Medium | High | $0.16 | Design a test strategy, analyze unclear requirements, trace a bug across services. | Higher cost than Sol; cannot resolve unknown facts without supporting evidence. |
| GPT-6.2 Astra · High | Very high | $0.16 | Investigate difficult failures and evaluate competing technical explanations. | More waiting and allowance consumption; can overcomplicate a bounded task. |
| GPT-6.2 Astra · Extra High / Max | Very high | $0.16 | Explore open-ended engineering problems with many constraints and trade-offs. | Weak value for urgent, routine work; extra effort does not guarantee correctness. |

Checked 29 Nov 2026. [Model fit](https://learn.chatgpt.com/docs/model-selection) · [Work and Codex](https://help.openai.com/en/articles/20001275-chatgpt-work-and-codex) · [API prices](https://developers.openai.com/api/docs/pricing) · [Luna price](https://developers.openai.com/api/docs/models/gpt-6-luna) · [Terra price](https://developers.openai.com/api/docs/models/gpt-6.1-terra) · [Plus price](https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus).

## Claude

**Claude Pro: $20/month** when billed monthly, before tax. Sonnet and Opus use the same plan allowance; higher effort reaches limits faster. Options depend on your plan and app.

| Model · effort | Usage | API example* | Good for | Weak at / trade-offs |
| --- | --- | --- | --- | --- |
| Claude Sonnet 5.5 · Low | Low | $0.04 | Rewrite an email, answer a focused question, summarize a short requirement. | Detailed root-cause analysis and tasks with many interacting constraints. |
| Claude Sonnet 5.5 · Medium | Low | $0.04 | Draft clear test cases, explain code, prepare a concise document from supplied facts. | Subtle logic flaws and ambiguous specifications may need more effort. |
| Claude Sonnet 5.5 · High | Medium | $0.04 | Review code, debug a contained problem, identify missing checks in an API test. | Long, difficult investigations may benefit from Opus; still needs execution evidence. |
| Claude Sonnet 5.5 · Extra High / Max | Very high | $0.04 | Work through a long coding or agent task with repeated tool use and verification. | Slow and allowance-heavy for simple tasks; more thinking cannot repair missing context. |
| Claude Opus 5.5 · Low | Medium | $0.08 | Assess a proposed solution or give a first review of a technical decision. | Higher price than Sonnet for straightforward drafting and extraction. |
| Claude Opus 5.5 · Medium | High | $0.08 | Analyze unclear requirements, design a test strategy, review a complex change. | Greater cost and latency; unsupported assumptions still need checking. |
| Claude Opus 5.5 · High | Very high | $0.08 | Investigate a difficult bug, challenge a design, compare several failure hypotheses. | Too costly for routine edits; can spend time exploring low-value alternatives. |
| Claude Opus 5.5 · Extra High / Max | Very high | $0.08 | Perform extended, correctness-critical investigations and complex agent work. | Long waits and heavy allowance use; tests and human review remain necessary. |

Checked 29 Nov 2026. [Models and API prices](https://platform.claude.com/docs/en/models/overview) · [Effort settings](https://support.claude.com/en/articles/8664678-change-the-model-effort-and-thinking-settings) · [Plan prices](https://claude.com/pricing).
