# AI models & usage

## Quick comparison

[Claude table](/learn/llm?topic=ai-models-and-usage&section=claude) · [GPT table](/learn/llm?topic=ai-models-and-usage&section=gpt) · [API cost by task](/learn/llm?topic=ai-models-and-usage&section=api-cost-by-task)

**Usage** means estimated consumption of the allowance included in the $20 plan. Labels compare rows within one provider and, like task fit, are editorial guidance, not measured percentages or guaranteed results. Higher plans raise the allowance; they do not change which rows cost more.

**Extra High / Max** groups the two highest effort settings. Max usually spends more tokens than Extra High and is not automatically better.

**API price** is the standard rate in US dollars per 1 million tokens, input / output, for text below each model's long-context threshold. Billed thinking counts as output. Effort does not change the rate; it changes how many tokens a task uses. Subscription use draws from your plan allowance instead, unless a row says it is paid separately. [API cost by task](/learn/llm?topic=ai-models-and-usage&section=api-cost-by-task) turns the rates into the cost of three typical tasks.

## Claude

**Claude Pro: $20/month** billed monthly or $17/month billed annually, before tax. Haiku, Sonnet and Opus draw from the same plan allowance, and higher effort reaches limits faster. **Fable is outside the Pro allowance:** each request is paid with usage credits at API rates. Apps mark each model's recommended effort as Default; options depend on your plan and app.

| Model · effort | Usage | API price per 1M | Strengths | Weak at / trade-offs |
| --- | --- | --- | --- | --- |
| Claude Haiku 5.5 · Low | Very low | $0.10 / $0.50 | **Coding:** Write small helpers, scripts and data transforms.<br>**Testing:** Generate test data, fixtures and simple unit tests.<br>**Documentation:** Summarize, extract fields and reformat text.<br>**Architecture:** Fill in files from a supplied structure.<br>**Diagnosis:** Triage logs and group errors by known patterns.<br>**Research:** Pull facts and fields from supplied documents. | **Coding:** Multi-file changes need small, explicit steps.<br>**Testing:** Subtle edge cases and complex state need a stronger model.<br>**Documentation:** Cannot verify facts missing from the source.<br>**Architecture:** Not a fit for original system design.<br>**Diagnosis:** Hidden or cross-service causes need deeper investigation.<br>**Research:** Cannot judge which sources are reliable. |
| Claude Sonnet 5.5 · Low | Low | $2 / $10 | **Coding:** Implement functions and small isolated features.<br>**Testing:** Write unit tests and small fixtures.<br>**Documentation:** Draft setup instructions and API examples.<br>**Architecture:** Scaffold components from a supplied design.<br>**Diagnosis:** Add targeted logging and reproduce a bug.<br>**Research:** Summarize one source and list its main claims. | **Coding:** Whole applications need smaller, explicit implementation tasks.<br>**Testing:** Complex state and integration cases need more effort.<br>**Documentation:** Cannot resolve missing or conflicting facts.<br>**Architecture:** Poor fit for designing a system from vague requirements.<br>**Diagnosis:** Root-cause exploration is limited.<br>**Research:** Comparisons across sources stay shallow. |
| Claude Sonnet 5.5 · Medium | Medium | $2 / $10 | **Coding:** Build a small app or API from clear requirements.<br>**Testing:** Create unit, API and integration tests.<br>**Documentation:** Write README files and API reference material.<br>**Architecture:** Design modules, interfaces and relational schemas.<br>**Diagnosis:** Reproduce and fix a contained failure.<br>**Research:** Compare a few sources and mark disagreements. | **Coding:** Large refactors need staged implementation and more context.<br>**Testing:** Complex E2E infrastructure may need higher effort.<br>**Documentation:** Accuracy depends on supplied facts.<br>**Architecture:** Ambiguous system-wide constraints need clarification.<br>**Diagnosis:** Cross-service causes need more context.<br>**Research:** Citations and dates still need checking. |
| Claude Sonnet 5.5 · High | High | $2 / $10 | **Coding:** Implement application features across several modules.<br>**Testing:** Build pytest or Playwright scaffolds, fixtures and CI.<br>**Documentation:** Write developer guides and integration documentation.<br>**Architecture:** Design app layers and integration contracts.<br>**Diagnosis:** Add diagnostics and fix multi-module failures.<br>**Research:** Run multi-step searches and keep a source list. | **Coding:** Long, difficult application builds may favor Opus.<br>**Testing:** Generated suites need real selectors, services and execution.<br>**Documentation:** More effort cannot repair missing facts.<br>**Architecture:** Complex distributed design needs broader context.<br>**Diagnosis:** Bottlenecks need profiling data.<br>**Research:** Long runs can drift; define the question and scope. |
| Claude Sonnet 5.5 · Extra High / Max | Very high | $2 / $10 | **Coding:** Build a multi-step application with tools and tests.<br>**Testing:** Create unit, API and E2E suites with CI.<br>**Documentation:** Write implementation guides and operational docs.<br>**Architecture:** Develop app architecture and migration steps.<br>**Diagnosis:** Instrument and repair failures across the workflow.<br>**Research:** Produce a sourced report from many searches. | **Coding:** Heavy time and allowance use for small applications.<br>**Testing:** Broad suites can still contain weak assertions or mocks.<br>**Documentation:** Overkill for short routine documents.<br>**Architecture:** Open-ended redesigns can consume effort without clear milestones.<br>**Diagnosis:** Missing logs or measurements still matter.<br>**Research:** Heavy allowance use where a short search would do. |
| Claude Opus 5.5 · Low | Medium | $4 / $20 | **Coding:** Build a well-specified component or service.<br>**Testing:** Create a focused test harness and fixtures.<br>**Documentation:** Write an implementation specification or ADR.<br>**Architecture:** Design a focused module and its interfaces.<br>**Diagnosis:** Implement a fix for a clearly isolated failure.<br>**Research:** Analyze a supplied paper or specification in depth. | **Coding:** Higher price than Sonnet for straightforward implementation.<br>**Testing:** Complex integration scenarios need more exploration.<br>**Documentation:** Poor value for extraction or rewriting.<br>**Architecture:** System-wide design needs more reasoning and constraints.<br>**Diagnosis:** Uncertain causes need deeper investigation.<br>**Research:** Poor value for quick lookups. |
| Claude Opus 5.5 · Medium | High | $4 / $20 | **Coding:** Build apps combining UI, services and storage.<br>**Testing:** Create test frameworks, integration suites and CI.<br>**Documentation:** Write architecture specs, API docs and setup guides.<br>**Architecture:** Design application boundaries and data contracts.<br>**Diagnosis:** Reproduce cross-component failures and implement fixes.<br>**Research:** Synthesize many sources into a structured report. | **Coding:** Greater cost and latency than Sonnet for routine features.<br>**Testing:** Test environments and dependencies remain project-specific.<br>**Documentation:** Unsupported claims still need sources.<br>**Architecture:** Missing requirements can invalidate a proposed architecture.<br>**Diagnosis:** Root causes require evidence.<br>**Research:** Unchecked sources can carry errors into the report. |
| Claude Opus 5.5 · High | Very high | $4 / $20 | **Coding:** Implement complex multi-service application features.<br>**Testing:** Build E2E, recovery and failure-path suites.<br>**Documentation:** Produce design specs, ADRs and runbooks.<br>**Architecture:** Design distributed workflows and rollout plans.<br>**Diagnosis:** Use traces and profiles to fix difficult failures.<br>**Research:** Weigh conflicting evidence and explain uncertainty. | **Coding:** Overkill for small, clearly bounded implementations.<br>**Testing:** Recovery and concurrency tests need representative systems.<br>**Documentation:** Can overwork a simple explanation.<br>**Architecture:** Loose constraints can lead to unnecessary complexity.<br>**Diagnosis:** Confirmation requires traces or reproduction.<br>**Research:** Cannot go beyond the sources it can access. |
| Claude Opus 5.5 · Extra High / Max | Very high | $4 / $20 | **Coding:** Build large applications in planned, tested stages.<br>**Testing:** Build cross-service, recovery and performance suites.<br>**Documentation:** Write system specs and migration documentation.<br>**Architecture:** Develop complex architecture and phased migration plans.<br>**Diagnosis:** Instrument and fix long chains of system failures.<br>**Research:** Run long, staged reviews across many sources. | **Coding:** Long builds need checkpoints and substantial allowance.<br>**Testing:** Complete suites still need meaningful assertions and execution.<br>**Documentation:** Overkill for routine drafting.<br>**Architecture:** Speculative alternatives can consume time without improving the design.<br>**Diagnosis:** Cannot replace missing production evidence.<br>**Research:** Long reviews need checkpoints and substantial allowance. |
| Claude Fable 5.2 · Medium | Paid credits on Pro | $8 / $40 | **Coding:** Carry long, multi-stage builds across many files.<br>**Testing:** Plan and build large suites for complex, stateful systems.<br>**Documentation:** Combine long specifications and many sources into one design.<br>**Architecture:** Work through hard trade-offs in large or legacy systems.<br>**Diagnosis:** Investigate long, ambiguous failure chains.<br>**Research:** Lead long, open-ended research across many sources. | **Coding:** Highest price; poor value for routine features.<br>**Testing:** Penetration-testing and exploit requests can be blocked and answered by a fallback model.<br>**Documentation:** Overkill for drafting, rewriting or translation.<br>**Architecture:** Business and deployment constraints must still be explicit.<br>**Diagnosis:** Cannot replace missing logs, traces or reproduction.<br>**Research:** Paid credits on Pro; overkill for routine lookups. |

Checked 30 Nov 2026. [Models and API prices](https://platform.claude.com/docs/en/models/overview) · [Effort settings](https://support.claude.com/en/articles/8664678-change-the-model-effort-and-thinking-settings) · [Plan prices](https://claude.com/pricing) · [Fable on your plan](https://support.claude.com/en/articles/15424964-claude-fable-models-on-your-plan) · [Fable safeguards](https://www.anthropic.com/news/claude-fable-and-mythos-5-2).

## GPT

**ChatGPT Plus: $20/month.** These model names refer to Work, Codex and the API; regular Chat keeps its own model choices. Availability depends on your account. **6.2 Sol is the recommended starting point for everyday work; 6.1 Sol is the previous version, still available in some pickers. Terra is the option for visual work and screen control.**

OpenAI's estimate of local messages per five hours on Plus: Luna 350–3,000, Terra 35–285, 6.1 Sol 15–160, 6.2 Sol 17–180, Astra 6–50. These are not fixed limits: cloud tasks use more, and weekly limits may also apply.

| Model · effort | Usage | API price per 1M | Strengths | Weak at / trade-offs |
| --- | --- | --- | --- | --- |
| GPT-6 Luna · Low | Very low | $0.10 / $0.50 | **Coding:** Write helpers, parsers and small scripts.<br>**Testing:** Write basic unit tests and fixtures.<br>**Documentation:** Draft README sections and data examples.<br>**Architecture:** Scaffold files from an explicit blueprint.<br>**Diagnosis:** Add logs for a known error.<br>**Research:** Extract facts and quotes from supplied documents. | **Coding:** Large applications need smaller, explicit steps.<br>**Testing:** Complex state and edge cases need deeper work.<br>**Documentation:** Cannot verify missing source facts.<br>**Architecture:** Not a strong fit for original system design.<br>**Diagnosis:** Hidden causes need more investigation.<br>**Research:** Cannot judge source reliability or resolve conflicts. |
| GPT-6.1 Terra · Medium | Low | $1 / $5 | **Coding:** Build UI components from clear mockups.<br>**Testing:** Write UI checks with supplied selectors.<br>**Documentation:** Create screen-flow and UI documentation.<br>**Architecture:** Sketch screen flows and component boundaries.<br>**Diagnosis:** Reproduce visual defects and add diagnostics.<br>**Research:** Read charts, tables and screenshots in supplied sources. | **Coding:** Backend-heavy application design favors stronger models.<br>**Testing:** Screenshots alone cannot supply real selectors or test data.<br>**Documentation:** Screenshots may omit important context.<br>**Architecture:** Distributed-system design is outside its main visual focus.<br>**Diagnosis:** Bottlenecks need profiling evidence.<br>**Research:** Long text-heavy comparisons favor Sol or Astra. |
| GPT-6.1 Sol · Medium (older option) | Medium | $2 / $10 | **Coding:** Build CRUD features and small services.<br>**Testing:** Write unit, API and integration tests.<br>**Documentation:** Write setup guides and API examples.<br>**Architecture:** Design straightforward modules and schemas.<br>**Diagnosis:** Implement fixes for reproducible bugs.<br>**Research:** Summarize and compare a few supplied sources. | **Coding:** Previous version at the same API price; start new work on 6.2 Sol.<br>**Testing:** Generated suites still need real dependencies and execution.<br>**Documentation:** Accuracy depends on supplied facts.<br>**Architecture:** Complex redesigns may need Astra.<br>**Diagnosis:** Root causes need logs and reproduction.<br>**Research:** Citations still need checking against the originals. |
| GPT-6.2 Sol · Low | Low | $2 / $10 | **Coding:** Implement a helper, form or endpoint.<br>**Testing:** Write unit tests and simple fixtures.<br>**Documentation:** Write README sections and API examples.<br>**Architecture:** Scaffold modules from a supplied plan.<br>**Diagnosis:** Add logs and fix a localized bug.<br>**Research:** Summarize one source and list its key claims. | **Coding:** Whole-app builds need staged tasks and clear interfaces.<br>**Testing:** Complex integration and E2E setup need more analysis.<br>**Documentation:** Ambiguous briefs need clarification.<br>**Architecture:** Poor fit for choosing an entire system design from vague goals.<br>**Diagnosis:** Limited exploration of competing causes.<br>**Research:** Comparisons across several sources stay shallow. |
| GPT-6.2 Sol · Medium | Medium | $2 / $10 | **Coding:** Build a small app with a UI and API.<br>**Testing:** Create unit, integration and API tests.<br>**Documentation:** Write setup guides and API documentation.<br>**Architecture:** Design modules, contracts and a database schema.<br>**Diagnosis:** Reproduce a bug and implement a fix.<br>**Research:** Compare 3–5 sources and note where they agree. | **Coding:** Large applications work better as bounded milestones.<br>**Testing:** Complex test infrastructure may need higher effort.<br>**Documentation:** Cannot confirm unsupported claims.<br>**Architecture:** Distributed trade-offs may need Astra or deeper reasoning.<br>**Diagnosis:** Cross-service failures need more context.<br>**Research:** Narrow searches miss sources; check citations. |
| GPT-6.2 Sol · High | High | $2 / $10 | **Coding:** Implement features across UI, API and storage.<br>**Testing:** Build a test framework with fixtures and CI.<br>**Documentation:** Write technical guides and implementation notes.<br>**Architecture:** Design service boundaries and data flows.<br>**Diagnosis:** Trace and fix cross-component failures.<br>**Research:** Run multi-step searches and keep a source log. | **Coding:** Slower and more costly for small isolated features.<br>**Testing:** E2E suites need working environments and real selectors.<br>**Documentation:** More effort cannot supply missing facts.<br>**Architecture:** Open-ended system design may favor Astra.<br>**Diagnosis:** Logs and reproduction remain necessary.<br>**Research:** Long runs can drift from the question; fix the scope first. |
| GPT-6.2 Sol · Extra High / Max | Very high | $2 / $10 | **Coding:** Build a scoped application in tested stages.<br>**Testing:** Build unit, API and E2E suites with CI.<br>**Documentation:** Write ADRs, API contracts and runbooks.<br>**Architecture:** Develop an architecture and migration plan.<br>**Diagnosis:** Instrument and fix complex failure chains.<br>**Research:** Build a sourced report that lists open questions. | **Coding:** Large builds consume substantial time and allowance.<br>**Testing:** Broad suites still need meaningful assertions and execution.<br>**Documentation:** Overkill for routine rewriting.<br>**Architecture:** Unbounded redesigns can expand scope and cost.<br>**Diagnosis:** Missing measurements still block confirmation.<br>**Research:** Heavy allowance use; more effort does not verify facts. |
| GPT-6.2 Astra · Low | High | $8 / $40 | **Coding:** Implement a module from a clear technical brief.<br>**Testing:** Create a targeted test harness and fixtures.<br>**Documentation:** Write a technical specification from supplied facts.<br>**Architecture:** Design a component and its API contracts.<br>**Diagnosis:** Implement a fix for an isolated cause.<br>**Research:** Analyze a supplied paper or dataset in depth. | **Coding:** Poor value for trivial components and scripts.<br>**Testing:** Complex failure scenarios need more reasoning.<br>**Documentation:** Expensive for simple translation.<br>**Architecture:** System-wide constraints need more exploration.<br>**Diagnosis:** Unclear causes need deeper investigation.<br>**Research:** Expensive for simple lookups and summaries. |
| GPT-6.2 Astra · Medium | Very high | $8 / $40 | **Coding:** Build multi-component apps and backend services.<br>**Testing:** Create test frameworks, environments and CI.<br>**Documentation:** Write architecture specs, ADRs and API docs.<br>**Architecture:** Design system boundaries, schemas and integrations.<br>**Diagnosis:** Add instrumentation and fix cross-service failures.<br>**Research:** Combine many sources into a report with trade-offs. | **Coding:** Higher cost than Sol for routine application features.<br>**Testing:** Frameworks need project-specific tooling and dependencies.<br>**Documentation:** Cannot establish facts without sources.<br>**Architecture:** Business and deployment constraints must be explicit.<br>**Diagnosis:** Bottleneck claims need measurements.<br>**Research:** Can repeat wrong claims unless originals are checked. |
| GPT-6.2 Astra · High | Very high | $8 / $40 | **Coding:** Implement complex features across services.<br>**Testing:** Build integration, recovery and failure-path tests.<br>**Documentation:** Produce design specs and operational runbooks.<br>**Architecture:** Design distributed flows and phased rollouts.<br>**Diagnosis:** Use profiles to find and fix bottlenecks.<br>**Research:** Evaluate conflicting evidence and compare methods. | **Coding:** Large implementations can consume substantial allowance.<br>**Testing:** Real recovery behavior needs representative environments.<br>**Documentation:** Can overcomplicate a short explanation.<br>**Architecture:** Overengineering is a risk when requirements are loose.<br>**Diagnosis:** Confirmation still requires traces or tests.<br>**Research:** Conclusions are limited by the sources it can reach. |
| GPT-6.2 Astra · Extra High / Max | Very high | $8 / $40 | **Coding:** Build large applications in planned, verified stages.<br>**Testing:** Build cross-service, recovery and performance suites.<br>**Documentation:** Write system specs, migration guides and runbooks.<br>**Architecture:** Develop complex architecture and phased migrations.<br>**Diagnosis:** Instrument, reproduce and fix difficult system failures.<br>**Research:** Run long literature or market reviews in stages. | **Coding:** Long builds need checkpoints and substantial allowance.<br>**Testing:** Performance claims need measured workloads and baselines.<br>**Documentation:** Overkill for simple working drafts.<br>**Architecture:** Speculative designs can grow costly and unnecessarily complex.<br>**Diagnosis:** Cannot replace missing production evidence.<br>**Research:** Long reviews consume substantial allowance; set checkpoints. |

Checked 30 Nov 2026. [Model fit](https://learn.chatgpt.com/docs/model-selection) · [Work and Codex](https://help.openai.com/en/articles/20001275-chatgpt-work-and-codex) · [Plus usage estimates](https://learn.chatgpt.com/docs/pricing) · [API prices](https://developers.openai.com/api/docs/pricing) · [Luna price](https://developers.openai.com/api/docs/models/gpt-6-luna) · [Terra price](https://developers.openai.com/api/docs/models/gpt-6.1-terra) · [Plus price](https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus).

## Head-to-head picks

Direct answers for close calls between two settings. Each table names a task and the better pick for it; the reasons rest on the providers' guidance linked below and, like the main tables, are editorial guidance rather than benchmark results. Pairs with a model unticked at the top of the page are hidden.

### Sonnet 5.5 High or Opus 5.5 Medium?

A close call on cost: Anthropic says Sonnet 5.5 at higher effort performs at a comparable level to Opus 5.5 at a similar cost per task, and both rate High plan usage above. Choose by the shape of the task: Sonnet for well-scoped work, Opus for judgment.

| Task | Pick | Why |
| --- | --- | --- |
| Implement a feature from a clear ticket with acceptance criteria | Claude Sonnet 5.5 · High | Well-scoped work is Sonnet's strength; extra thinking covers edge cases. |
| Fix a bug that has a stack trace and steps to reproduce | Claude Sonnet 5.5 · High | The evidence points to the cause; little open-ended judgment is needed. |
| Write a test suite from an existing test plan | Claude Sonnet 5.5 · High | The plan fixes the scope; the work is careful execution. |
| Produce documents, slides or spreadsheets | Claude Sonnet 5.5 · High | Anthropic names polished documents, slides and spreadsheets as a Sonnet strength. |
| Design a test strategy from vague requirements | Claude Opus 5.5 · Medium | Open-ended work that depends on judgment about risk and priorities. |
| Change unfamiliar code whose intent is unclear | Claude Opus 5.5 · Medium | Anthropic positions Opus for complex work that needs careful judgment. |
| Not sure | Claude Opus 5.5 · Medium | Anthropic recommends starting with Opus 5.5, and Medium is its default. |

### Sonnet 5.5 High or Opus 5.5 High?

Opus High costs more per task: twice the token price plus more thinking than Opus Medium, Very high plan usage against High. Pay for it when a wrong answer is expensive.

| Task | Pick | Why |
| --- | --- | --- |
| A routine feature, test suite or document | Claude Sonnet 5.5 · High | Opus High rarely changes the result of well-scoped work but costs more. |
| Many similar tasks: bulk test cases or the same change in many files | Claude Sonnet 5.5 · High | Volume multiplies the price difference. |
| Long agent sessions on the Pro plan | Claude Sonnet 5.5 · High | Opus High drains the shared allowance fastest. |
| A bug Sonnet High already failed to fix | Claude Opus 5.5 · High | Move to the stronger model and keep the thinking budget. |
| An architecture or data-model decision that is costly to reverse | Claude Opus 5.5 · High | Anthropic says Opus stays clearly stronger at complex, open-ended work. |
| Concurrency, recovery or security test design | Claude Opus 5.5 · High | Many interacting failure modes reward deeper reasoning. |
| Not sure | Claude Sonnet 5.5 · High | Start here and escalate to Opus High after a failed attempt. |

### Opus 5.5 Medium or Opus 5.5 High?

Same model and token price; High thinks longer, so it is slower and moves plan usage from High to Very high. Anthropic reports that Opus 5.5 at Medium matches or exceeds Opus 5 at High on coding and knowledge-work evaluations.

| Task | Pick | Why |
| --- | --- | --- |
| Daily features, reviews and documentation | Claude Opus 5.5 · Medium | The default and strong enough for most work. |
| Interactive work: quick iterations and follow-up questions | Claude Opus 5.5 · Medium | Faster replies; High adds waiting time to every turn. |
| Close to your weekly limit | Claude Opus 5.5 · Medium | High reaches plan limits faster. |
| A Medium answer was shallow or missed cases | Claude Opus 5.5 · High | Raise effort before switching to a bigger model. |
| Tricky logic: state machines, concurrency, dates and time zones | Claude Opus 5.5 · High | When one missed case breaks the result, longer thinking pays off. |
| Cross-checking long specifications or many sources | Claude Opus 5.5 · High | More thinking lets it compare more material before answering. |
| Not sure | Claude Opus 5.5 · Medium | Start at the default and raise effort only when the answer falls short. |

### GPT-6.2 Sol High or Astra Medium?

Astra costs four times Sol per token, and on Plus OpenAI estimates 6–50 Astra messages against 17–180 Sol messages per five hours. OpenAI suggests starting most Work and Codex tasks on Sol and keeping Astra for demanding professional work.

| Task | Pick | Why |
| --- | --- | --- |
| Implement a feature from a clear ticket | GPT-6.2 Sol · High | Everyday coding is what Sol is for; Astra's price buys little here. |
| Write a test suite from a test plan | GPT-6.2 Sol · High | Careful execution of a fixed scope. |
| Many similar tasks | GPT-6.2 Sol · High | The fourfold token price multiplies with volume. |
| Build slides or spreadsheets from a template | GPT-6.2 Astra · Medium | OpenAI lists template-based slides and spreadsheets as Astra work. |
| Analyze scientific or research data | GPT-6.2 Astra · Medium | Also on OpenAI's list of demanding Astra work. |
| Carry a hard project across a large codebase from start to finish | GPT-6.2 Astra · Medium | OpenAI describes Astra as the model for the hardest projects, from start to finish. |
| Not sure | GPT-6.2 Sol · High | OpenAI's suggested starting point; move to Astra when Sol falls short. |

### GPT-6.2 Sol Extra High / Max or Astra Medium?

Both rate Very high plan usage. On Cognition's FrontierCode 2.0, OpenAI reports Sol within 0.5 points of Astra at about one-fifth the cost per task, with both at max effort. The top settings are slow, so the Sol side suits unattended work.

| Task | Pick | Why |
| --- | --- | --- |
| Code changes in a real codebase that must be merge-ready | GPT-6.2 Sol · Extra High / Max | Near-Astra results on FrontierCode 2.0 at about a fifth of the cost, both at max. |
| Long unattended coding runs | GPT-6.2 Sol · Extra High / Max | The lower cost per task adds up over many steps. |
| Interactive work where you wait for each answer | GPT-6.2 Astra · Medium | The top Sol settings are slow; Astra Medium answers sooner. |
| Documents, slides and data analysis | GPT-6.2 Astra · Medium | Astra's listed strengths beyond code. |
| Not sure, coding task | GPT-6.2 Sol · Extra High / Max | The benchmark gap is small and the cost gap is large. |

### GPT-6.2 Astra Medium or Astra High?

Same model and token price; High thinks longer and uses more of the allowance, although both rate Very high plan usage. OpenAI's advice is to keep the lightest setting that meets your quality bar.

| Task | Pick | Why |
| --- | --- | --- |
| Most Astra work: projects, documents and data | GPT-6.2 Astra · Medium | Enough for the work Astra is chosen for. |
| Interactive iteration | GPT-6.2 Astra · Medium | Faster replies on every turn. |
| Close to your five-hour or weekly limit | GPT-6.2 Astra · Medium | High uses the allowance faster. |
| A Medium answer missed cases or stopped short | GPT-6.2 Astra · High | Raise effort when the lighter setting falls below your bar. |
| Failure analysis across several services | GPT-6.2 Astra · High | Many interacting causes reward longer reasoning. |
| Not sure | GPT-6.2 Astra · Medium | Start lighter, then raise effort if needed. |

Checked 30 Nov 2026. [Sonnet 5.5 and Opus 5.5](https://www.anthropic.com/claude-sonnet-5-5) · [Opus 5.5 effort](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5-5) · [Claude models](https://platform.claude.com/docs/en/models/overview) · [GPT-6.2 launch](https://openai.com/index/introducing-gpt-6-2-astra-sol) · [Model fit](https://learn.chatgpt.com/docs/model-selection).

## API cost by task

What one task costs at standard API rates, without batch discounts, tools or tax. Use it to compare models, not to predict a bill: thinking is billed as output, so an effort that doubles the thinking roughly doubles the output part of the cost. On Claude Pro, Fable is billed at these rates through usage credits.

- **Quick answer:** 2,000 input + 1,000 output tokens.
- **Pull-request review:** 50,000 input + 5,000 output tokens.
- **Agent session:** 40 requests with 1,000,000 input tokens in total, 90% of them read from the prompt cache, plus 60,000 output tokens. Cache-write surcharges are not included.

| Model | Quick answer | Pull-request review | Agent session |
| --- | --- | --- | --- |
| Claude Haiku 5.5 | $0.0007 | $0.0075 | $0.049 |
| Claude Sonnet 5.5 | $0.014 | $0.15 | $0.89 |
| Claude Opus 5.5 | $0.028 | $0.30 | $1.78 |
| Claude Fable 5.2 | $0.056 | $0.60 | $3.38 |
| GPT-6 Luna | $0.0007 | $0.0075 | $0.049 |
| GPT-6.1 Terra | $0.007 | $0.075 | $0.45 |
| GPT-6.1 Sol | $0.014 | $0.15 | $0.89 |
| GPT-6.2 Sol | $0.014 | $0.15 | $0.89 |
| GPT-6.2 Astra | $0.056 | $0.60 | $3.56 |

Cached input per 1M tokens: $0.01 for Luna and Haiku 5.5, $0.05 for Terra, $0.10 for Sol and Sonnet 5.5, $0.20 for Opus 5.5 and Fable 5.2, $0.40 for Astra. Prices from the price links under the GPT and Claude tables.
