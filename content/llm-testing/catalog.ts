import sourcesData from "./sources.json";
import overview from "./00-generative-ai-overview.md?raw";
import overviewUk from "./00-generative-ai-overview.uk.md?raw";
import problemSpace from "./01-llm-testing-problem-space.md?raw";
import problemSpaceUk from "./01-llm-testing-problem-space.uk.md?raw";
import llmFoundations from "./02-llm-foundations.md?raw";
import llmFoundationsUk from "./02-llm-foundations.uk.md?raw";
import embeddingsSimilarity from "./03-embeddings-similarity.md?raw";
import embeddingsSimilarityUk from "./03-embeddings-similarity.uk.md?raw";
import applicationAnatomy from "./04-llm-application-anatomy.md?raw";
import applicationAnatomyUk from "./04-llm-application-anatomy.uk.md?raw";
import promptsAsArtifacts from "./05-prompts-as-artifacts.md?raw";
import promptsAsArtifactsUk from "./05-prompts-as-artifacts.uk.md?raw";
import structuredOutput from "./06-structured-output-validation.md?raw";
import structuredOutputUk from "./06-structured-output-validation.uk.md?raw";
import testingWithoutModel from "./07-testing-without-the-model.md?raw";
import testingWithoutModelUk from "./07-testing-without-the-model.uk.md?raw";
import evaluationFundamentals from "./08-evaluation-fundamentals.md?raw";
import evaluationFundamentalsUk from "./08-evaluation-fundamentals.uk.md?raw";
import codeBasedScorers from "./09-code-based-scorers.md?raw";
import codeBasedScorersUk from "./09-code-based-scorers.uk.md?raw";
import modelGradedEvaluation from "./10-model-graded-evaluation.md?raw";
import modelGradedEvaluationUk from "./10-model-graded-evaluation.uk.md?raw";
import evalStatistics from "./11-eval-statistics.md?raw";
import evalStatisticsUk from "./11-eval-statistics.uk.md?raw";
import ragTesting from "./12-rag-testing.md?raw";
import ragTestingUk from "./12-rag-testing.uk.md?raw";
import agentTesting from "./13-agent-testing.md?raw";
import agentTestingUk from "./13-agent-testing.uk.md?raw";
import securityRedTeaming from "./14-security-red-teaming.md?raw";
import securityRedTeamingUk from "./14-security-red-teaming.uk.md?raw";
import productionQuality from "./15-production-quality.md?raw";
import productionQualityUk from "./15-production-quality.uk.md?raw";
import proPractice from "./16-pro-practice.md?raw";
import proPracticeUk from "./16-pro-practice.uk.md?raw";
import aiReliability from "./17-ai-reliability.md?raw";
import aiReliabilityUk from "./17-ai-reliability.uk.md?raw";
import usingAiReliably from "./18-using-ai-reliably.md?raw";
import usingAiReliablyUk from "./18-using-ai-reliably.uk.md?raw";
import aiModelsAndUsage from "./19-ai-models-and-usage.md?raw";
import aiModelsAndUsageUk from "./19-ai-models-and-usage.uk.md?raw";

export type LlmTestingLevel = "beginner" | "intermediate" | "advanced" | "pro";

export interface LlmTestingSource {
  id: string;
  title: string;
  publisher: string;
  kind: string;
  status: string;
  url: string;
  role: string;
  checkedAt: string;
}

export interface LlmTestingTopic {
  id: string;
  label: string;
  labelUk: string;
  level: LlmTestingLevel;
  description: string;
  descriptionUk: string;
  status: "published";
  markdown: string;
  markdownUk: string;
  sourceIds: string[];
}

type TopicFields = Omit<LlmTestingTopic, "status" | "markdown" | "markdownUk" | "sourceIds">;

/** Only written chapters are listed; planned chapters are added here when their content exists. */
const chapter = (
  fields: TopicFields,
  markdown: string,
  markdownUk: string,
  sourceIds: string[] = [],
): LlmTestingTopic => ({ ...fields, status: "published", markdown, markdownUk, sourceIds });

const topics: LlmTestingTopic[] = [
  chapter({
    id: "generative-ai-overview",
    label: "Generative AI & LLM overview",
    labelUk: "Огляд генеративного AI та LLM",
    level: "beginner",
    description: "AI, ML and generative models; how LLMs fit; model versus application architecture; foundational terminology, common patterns and the learning roadmap.",
    descriptionUk: "AI, ML і генеративні моделі; місце LLM; архітектура застосунку; основні терміни, підходи та маршрут навчання.",
  }, overview, overviewUk, ["karpathy-intro-llms","vaswani-attention","anthropic-messages-api","openai-text-guide","lewis-rag","nist-ai-600-1","ollama"]),
  chapter({
    id: "llm-foundations",
    label: "How LLMs generate text",
    labelUk: "Як LLM генерують текст",
    level: "beginner",
    description: "Tokenization with byte-pair encoding, the generation loop, softmax, temperature, top-k and top-p, non-determinism at temperature 0, training stages, hallucination, long contexts and reasoning models.",
    descriptionUk: "Токенізація методом BPE, цикл генерації, softmax, температура, top-k і top-p, недетермінованість за нульової температури, навчання, галюцинації, довгий контекст і моделі міркування.",
  }, llmFoundations, llmFoundationsUk, ["sennrich-bpe", "tiktoken", "vaswani-attention", "alammar-transformer", "karpathy-intro-llms", "holtzman-nucleus", "thinking-machines-nondeterminism", "ouyang-instructgpt", "rafailov-dpo", "sharma-sycophancy", "rottger-xstest", "kalai-why-hallucinate", "maynez-faithfulness", "liu-lost-middle", "hsieh-ruler", "turpin-cot-faithfulness"]),
  chapter({
    id: "using-ai-reliably",
    label: "Using AI reliably at work",
    labelUk: "Надійне використання AI в роботі",
    level: "beginner",
    description: "Everyday AI use: relevant context, source checks, uncertainty, review by another AI, human oversight, reusable prompts and worked examples for emails, tasks, summaries and test data.",
    descriptionUk: "AI у щоденній роботі: доречний контекст, перевірка джерел, невизначеність, перегляд іншою моделлю та людиною, готові промпти й розібрані приклади листів, задач, узагальнень і тестових даних.",
  }, usingAiReliably, usingAiReliablyUk, ["anthropic-reduce-hallucinations", "liu-lost-middle", "huang-self-correction", "du-multiagent-debate", "smit-debate-strategies", "lee-critical-thinking"]),
  chapter({
    id: "ai-models-and-usage",
    label: "AI models & usage",
    labelUk: "Моделі AI та ліміти",
    level: "beginner",
    description: "GPT and Claude model–effort reference, task-based subscription allowance estimates, historical measurements and personal calibration.",
    descriptionUk: "Довідка моделей GPT і Claude та рівнів міркувань, оцінка витрат ліміту на задачу, історичні вимірювання й особисте калібрування.",
  }, aiModelsAndUsage, aiModelsAndUsageUk, ["openai-model-selection", "openai-shared-usage", "claude-effort-settings", "codex-usage-observations", "codexometer", "codexbar"]),
  chapter({
    id: "embeddings-similarity",
    label: "Embeddings and similarity",
    labelUk: "Векторні подання та семантична подібність",
    level: "beginner",
    description: "Embedding models, cosine similarity and distance, why similarity is not equivalence, calibrating thresholds, exact and approximate vector search, and embeddings as a test-engineering tool.",
    descriptionUk: "Моделі векторних подань, косинусна подібність і відстань, відмінність подібності від еквівалентності, калібрування порогів, точний і наближений векторний пошук.",
  }, embeddingsSimilarity, embeddingsSimilarityUk, ["muennighoff-mteb", "mteb-leaderboard", "reimers-sbert", "sbert-docs", "openai-embeddings-guide", "malkov-hnsw", "faiss", "pgvector"]),
  chapter({
    id: "llm-application-anatomy",
    label: "LLM application anatomy and APIs",
    labelUk: "Анатомія LLM-застосунку та API",
    level: "beginner",
    description: "Architecture of an LLM application, chat API requests and responses, stop reasons, streaming, errors and retries, token cost per resolved task, and what to record for every model call.",
    descriptionUk: "Компоненти застосунку, запити й відповіді API, причини завершення, потокове передавання, помилки й повторні спроби, вартість розв’язаної задачі та журналювання викликів.",
  }, applicationAnatomy, applicationAnatomyUk, ["anthropic-messages-api", "anthropic-stop-reasons", "anthropic-errors", "anthropic-streaming", "openai-text-guide", "openai-error-codes", "openai-streaming", "openai-prompt-caching", "aws-backoff-jitter", "litellm", "ollama-openai-compat"]),
  chapter({
    id: "prompts-as-artifacts",
    label: "Prompts as testable artifacts",
    labelUk: "Промпти як артефакти, які можна тестувати",
    level: "beginner",
    description: "Prompt anatomy, techniques and their failure modes, safe templates and fuzz tests, prompt versioning with a CI lock check, reviewing prompts and prompt diffs, sensitivity experiments and verifiable instructions.",
    descriptionUk: "Будова промпту, техніки та їхні обмеження, безпечні шаблони, фаззинг, версіонування й перевірка версії в CI, аналіз змін і чутливості та перевірювані інструкції.",
  }, promptsAsArtifacts, promptsAsArtifactsUk, ["sclar-prompt-format", "lu-example-order", "zhao-calibrate", "wei-chain-of-thought", "zhou-ifeval", "anthropic-prompt-engineering", "openai-prompt-engineering", "langfuse-prompt-management", "jinja", "python-string-template"]),
  chapter({
    id: "structured-output-validation",
    label: "Structured output and validation",
    labelUk: "Структуровані відповіді та їх перевірка",
    level: "beginner",
    description: "Designing output contracts with JSON Schema and Pydantic, the extract, validate, repair and fallback pipeline, provider-native structured outputs and their limits, truncation, test cases and field-level accuracy.",
    descriptionUk: "Контракти відповіді з JSON Schema і Pydantic; витягування, перевірка, виправлення та резервна обробка; обмеження структурованої генерації, обрізання й точність полів.",
  }, structuredOutput, structuredOutputUk, ["json-schema-docs", "pydantic-docs", "anthropic-structured-outputs", "openai-structured-outputs", "rfc8259", "hypothesis-docs", "hypothesis-jsonschema", "tam-format-restrictions", "willard-guided-generation"]),
  chapter({
    id: "llm-testing-problem-space",
    label: "Why LLM testing is different",
    labelUk: "Чим особливе тестування LLM",
    level: "beginner",
    description: "LLM systems vs models, the test oracle problem and oracle types, sources of variability, quality characteristics, turning vague requirements into testable criteria, and evaluation fundamentals.",
    descriptionUk: "Модель і система на її основі, проблема тестового оракула, джерела мінливості, характеристики якості, перевірювані вимоги та основи оцінювання.",
  }, problemSpace, problemSpaceUk, ["barr-oracle-problem", "chen-behavior-drift", "iso-25010", "iso-25059", "istqb-ctai", "husain-evals", "ollama"]),
  chapter({
    id: "testing-without-the-model",
    label: "Testing LLM code without the model",
    labelUk: "Тестування коду LLM-застосунку без моделі",
    level: "intermediate",
    description: "Test doubles for model clients, dependency injection, context-assembly invariants, prompt snapshots, record and replay, contract fixtures, tool routing and authorization, and organizing offline, live and evaluation test layers.",
    descriptionUk: "Тестові двійники, впровадження залежностей, збирання контексту, знімки промптів, запис і відтворення, контрактні фікстури, маршрутизація й авторизація інструментів та рівні тестів.",
  }, testingWithoutModel, testingWithoutModelUk, ["fowler-test-double", "fowler-mocks-arent-stubs", "vcrpy-docs", "pytest-recording", "syrupy", "pytest-monkeypatch", "pytest-markers", "pytest-asyncio", "hypothesis-docs"]),
  chapter({
    id: "evaluation-fundamentals",
    label: "Evaluation methodology and datasets",
    labelUk: "Методологія оцінювання та набори даних",
    level: "intermediate",
    description: "Evaluations as experiments: success criteria, error analysis with open and axial coding, datasets built from production logs, synthetic cases with pairwise coverage, labels and Cohen's kappa, splits and contamination, running evaluations, frameworks, and reading flipped cases.",
    descriptionUk: "Оцінювання як експеримент: критерії успіху, аналіз помилок, відкрите й осьове кодування, набори даних із журналів, синтетичні приклади, попарне покриття, розмітка, каппа Коена, витік між вибірками та зміни вердиктів.",
  }, evaluationFundamentals, evaluationFundamentalsUk, ["husain-evals", "husain-evals-faq", "husain-field-guide", "shankar-validators", "anthropic-develop-tests", "gebru-datasheets", "liang-helm", "sainz-contamination", "cohen-kappa", "landis-koch", "nist-combinatorial", "promptfoo-intro", "promptfoo-assertions", "deepeval-github", "inspect-ai", "openai-evals", "yan-llm-patterns"]),
  chapter({
    id: "code-based-scorers",
    label: "Code-based scorers and metrics",
    labelUk: "Програмні оцінювачі та метрики",
    level: "intermediate",
    description: "Scorers as tested software: assertions without a reference, exact match and token F1, fact-based scoring validated against human labels, BLEU and ROUGE step by step, BERTScore, classification metrics, execution-based scoring and a scoring harness with slices.",
    descriptionUk: "Оцінювачі як програмне забезпечення: перевірки без еталона, точний збіг, token F1, оцінювання фактів, BLEU, ROUGE, BERTScore, метрики класифікації, перевірка виконанням та аналіз зрізів.",
  }, codeBasedScorers, codeBasedScorersUk, ["rajpurkar-squad", "papineni-bleu", "lin-och-orange", "chen-cherry-bleu-smoothing", "lin-rouge", "rouge-score", "post-sacrebleu", "novikova-nlg-metrics", "zhang-bertscore", "sklearn-metrics", "chen-humaneval", "zhong-test-suite-sql", "python-sqlite3", "anthropic-develop-tests", "promptfoo-assertions", "deepeval-custom-metrics", "hypothesis-docs", "husain-evals"]),
  chapter({
    id: "model-graded-evaluation",
    label: "LLM-as-a-judge",
    labelUk: "LLM як оцінювач",
    level: "intermediate",
    description: "Judges as measuring instruments: when to use one, judge designs, writing judge prompts, validation against human labels with TPR, TNR and kappa, correcting judged pass rates, measuring position and verbosity bias, keeping judges reliable, and metamorphic relations.",
    descriptionUk: "Моделі-оцінювачі як вимірювальні інструменти: критерії, промпти, звіряння з людською розміткою, TPR, TNR і каппа, коригування частки успіху, позиційне упередження та перевага багатослівних відповідей.",
  }, modelGradedEvaluation, modelGradedEvaluationUk, ["zheng-judge", "wang-fair-evaluators", "liu-geval", "panickssery-self-preference", "thakur-judging-judges", "saito-verbosity", "kim-prometheus", "husain-llm-judge", "yan-llm-evaluators", "shankar-validators", "judgy", "rogan-gladen", "cohen-kappa", "anthropic-structured-outputs", "anthropic-develop-tests", "chen-metamorphic"]),
  chapter({
    id: "eval-statistics",
    label: "Statistics for evaluation",
    labelUk: "Статистика для оцінювання",
    level: "advanced",
    description: "Confidence intervals for pass rates, paired comparisons with McNemar's test, the bootstrap, pass@k and pass^k for repeated runs, clustered errors, sample size and power, multiple comparisons, and release gates with a non-inferiority margin.",
    descriptionUk: "Довірчі інтервали, критерій Мак-Немара, бутстреп, pass@k і pass^k, залежні помилки, розмір вибірки, статистична потужність, множинні порівняння та межа допустимого погіршення.",
  }, evalStatistics, evalStatisticsUk, ["miller-error-bars", "anthropic-statistical-evals", "wilson-1927", "brown-cai-dasgupta", "mcnemar-1947", "dietterich-1998", "koehn-bootstrap", "dror-significance", "card-power", "connor-1987", "holm-1979", "chen-humaneval", "yao-tau-bench", "madaan-variance", "thinking-machines-nondeterminism", "statsmodels-proportion-confint", "statsmodels-mcnemar", "python-statistics"]),
  chapter({
    id: "rag-testing",
    label: "Evaluating RAG systems",
    labelUk: "Оцінювання систем RAG",
    level: "advanced",
    description: "How RAG systems work and fail stage by stage: chunking invariants, retrieval metrics with relevance labels, the RAG triad, claim-level faithfulness and citations, unanswerable questions, robustness and access-control tests, metric libraries and safe changes.",
    descriptionUk: "Етапи RAG і типові збої: поділ документів, релевантність пошуку, тріада RAG, відповідність джерелам, посилання для тверджень, запитання без відповіді, стійкість і контроль доступу.",
  }, ragTesting, ragTestingUk, ["lewis-rag", "gao-rag-survey", "es-ragas", "ragas-docs", "saad-falcon-ares", "trulens-rag-triad", "min-factscore", "jarvelin-ndcg", "manning-ir-evaluation", "robertson-bm25", "thakur-beir", "nogueira-reranking", "anthropic-contextual-retrieval", "liu-lost-middle", "maynez-faithfulness"]),
  chapter({
    id: "agent-testing",
    label: "Evaluating agents and tool use",
    labelUk: "Оцінювання агентів і викликів інструментів",
    level: "advanced",
    description: "How tool calling and agent loops work, validating and authorizing tool calls, outcome and trajectory evaluation, fault injection and honest failure, deterministic environments, simulated users, pass^k, permissions and approvals, MCP servers and agent benchmarks.",
    descriptionUk: "Виклики інструментів і цикли агентів, перевірка аргументів та авторизації, результат і траєкторія, внесення збоїв, коректна відмова, симуляції, pass^k, дозволи, MCP-сервери й порівняльні тести.",
  }, agentTesting, agentTestingUk, ["yao-react", "anthropic-building-agents", "anthropic-tool-use", "openai-function-calling", "mcp-tools-spec", "mcp-inspector", "yao-tau-bench", "jimenez-swe-bench", "zhou-webarena", "mialon-gaia", "liu-agentbench", "bfcl"]),
  chapter({
    id: "security-red-teaming",
    label: "Security, red teaming and guardrails",
    labelUk: "Безпека, імітація атак і захисні механізми",
    level: "advanced",
    description: "Threat models and the OWASP Top 10 for LLM applications, prompt injection tested on the assumption that the model is fooled, jailbreaks with over-refusal, leakage and canaries, output handling, guardrails evaluated per attack category, counterfactual fairness, consumption limits and red teaming as a process.",
    descriptionUk: "Модель загроз, OWASP Top 10 для LLM, ін’єкція інструкцій, обхід захисту, надмірні відмови, витоки даних, контрольні маркери, обробка відповідей, перевірка справедливості та обмеження споживання.",
  }, securityRedTeaming, securityRedTeamingUk, ["owasp-llm-top10", "willison-lethal-trifecta", "greshake-indirect-injection", "debenedetti-camel", "hines-spotlighting", "wallace-instruction-hierarchy", "zou-gcg", "anthropic-many-shot", "russinovich-crescendo", "mazeika-harmbench", "rottger-xstest", "carlini-extraction", "inan-llama-guard", "parrish-bbq", "garak", "pyrit", "promptfoo-red-team", "mitre-atlas", "nist-ai-600-1", "presidio", "owasp-xss-cheatsheet", "eu-ai-act"]),
  chapter({
    id: "production-quality",
    label: "Production quality",
    labelUk: "Якість у промисловому середовищі",
    level: "advanced",
    description: "Release gates in CI/CD over quality, latency, cost and slices, tracing with the OpenTelemetry conventions, latency percentiles and capacity, cost per resolved task, online evaluation with control charts and drift indices, user feedback, model migrations, experiments without peeking, and incidents.",
    descriptionUk: "Критерії випуску в CI/CD за якістю, затримкою й вартістю, трасування OpenTelemetry, пропускна здатність, вартість вирішеної задачі, вибірковий контроль, дрейф, відгуки, міграції, експерименти та інциденти.",
  }, productionQuality, productionQualityUk, ["otel-genai-semconv", "langfuse-observability", "arize-phoenix", "google-sre-monitoring", "little-1961", "aws-backoff-jitter", "anthropic-errors", "anthropic-prompt-caching", "openai-prompt-caching", "nist-p-chart", "nist-control-chart-rules", "yurdakul-psi", "husain-field-guide", "chen-behavior-drift", "anthropic-model-deprecations", "openai-deprecations", "google-sre-canarying", "miller-how-not-ab-test", "johari-always-valid", "fabijan-srm"]),
  chapter({
    id: "ai-reliability",
    label: "Reliable AI pipelines",
    labelUk: "Надійні AI-процеси",
    level: "advanced",
    description: "Conditional guarantees, hallucination control, evidence and claim validation, constrained answers, workflow invariants, abstention, reviewer limitations, risk measurement and an end-to-end reliability design.",
    descriptionUk: "Умовні гарантії, контроль галюцинацій, перевірка джерел і тверджень, обмеження відповідей, інваріанти процесу, утримання від відповіді, межі оцінювачів і вимірювання ризику.",
  }, aiReliability, aiReliabilityUk, ["nist-ai-600-1", "lewis-rag", "anthropic-building-agents", "json-schema-docs", "owasp-llm-top10", "debenedetti-camel", "anthropic-reduce-hallucinations", "anthropic-citations", "huang-self-correction", "farquhar-semantic-entropy", "quach-conformal-language"]),
  chapter({
    id: "pro-practice",
    label: "Benchmarks, human evaluation and governance",
    labelUk: "Порівняльні тести, людське оцінювання та управління",
    level: "pro",
    description: "Reading public benchmarks and detecting contamination, choosing a model on the Pareto front, custom benchmarks with item analysis, human evaluation with Krippendorff's alpha and Bradley–Terry rankings, multimodal and voice testing, governance evidence for NIST AI RMF and the EU AI Act, evaluation platforms and quality strategy.",
    descriptionUk: "Публічні тести й забруднення вибірок, вибір моделі на фронті Парето, власні тести, альфа Кріппендорфа, модель Бредлі—Террі, мультимодальність, голос, NIST AI RMF, EU AI Act та стратегія якості.",
  }, proPractice, proPracticeUk, ["hendrycks-mmlu", "wang-mmlu-pro", "rein-gpqa", "chen-humaneval", "jimenez-swe-bench", "yao-tau-bench", "zhou-webarena", "liang-helm", "white-livebench", "eleuther-lm-eval-harness", "inspect-ai", "sainz-contamination", "brown-gpt3", "zhang-gsm1k", "srivastava-big-bench", "gema-mmlu-errors", "vania-irt", "polo-tinybenchmarks", "gebru-datasheets", "cohen-kappa", "krippendorff-computing-alpha", "krippendorff-reliability-2004", "chiang-chatbot-arena", "lmsys-style-control", "bradley-terry-1952", "hunter-mm-bradley-terry", "jiwer", "nist-ai-rmf", "nist-ai-600-1", "eu-ai-act", "eu-ai-omnibus-2026", "iso-42001", "mitchell-model-cards"]),
];

export const llmTestingCatalog = {
  title: "Generative AI & LLM",
  titleUk: "Генеративний AI та LLM",
  description: "A course from generative AI concepts through model mechanics and application engineering to evaluation, RAG, agents, security and production practice.",
  descriptionUk: "Курс від основ генеративного AI та механіки моделей до розробки застосунків, оцінювання, RAG, агентів, безпеки й експлуатації.",
  sources: sourcesData as LlmTestingSource[],
  topics,
};

export default llmTestingCatalog;
