export interface ReviewFinding {
  ruleId: string;
  category: string;
  severity: "critical" | "high" | "medium" | "low" | "info";
  confidence: "high" | "medium" | "low";
  title: string;
  line: number;
  evidence: string;
  explanation: string;
  recommendation: string;
  requiresManualVerification: boolean;
}

type Rule = {
  id: string;
  category: string;
  severity: ReviewFinding["severity"];
  confidence: ReviewFinding["confidence"];
  title: string;
  pattern: RegExp;
  explanation: string;
  recommendation: string;
  manual?: boolean;
};

const rules: Rule[] = [
  {
    id: "MAGENTO.PHP.OBJECT_MANAGER",
    category: "architecture",
    severity: "medium",
    confidence: "high",
    title: "Direct ObjectManager usage detected",
    pattern: /\bObjectManager\b|ObjectManager::getInstance\s*\(/,
    explanation: "Direct ObjectManager usage can hide dependencies and make code harder to test. Some framework-level or generated-code contexts may be exceptions.",
    recommendation: "Prefer constructor dependency injection or an appropriate Magento factory. Verify whether this occurrence is in an allowed framework context.",
    manual: true
  },
  {
    id: "PHP.DEBUG.OUTPUT",
    category: "code-quality",
    severity: "medium",
    confidence: "high",
    title: "Debug output or process termination detected",
    pattern: /\b(var_dump|print_r|dd)\s*\(|\b(die|exit)\s*(\(|;)/,
    explanation: "Debug output or forced termination may leak information or interrupt application execution.",
    recommendation: "Remove debugging statements and use an appropriate logger or exception flow."
  },
  {
    id: "PHP.FILE.WRITE",
    category: "security",
    severity: "low",
    confidence: "medium",
    title: "Direct file write detected",
    pattern: /\bfile_put_contents\s*\(/,
    explanation: "Direct file writes require careful path, permission and input validation.",
    recommendation: "Validate and constrain file paths; consider Magento filesystem abstractions where appropriate.",
    manual: true
  },
  {
    id: "PHP.SUPERGLOBAL",
    category: "security",
    severity: "low",
    confidence: "medium",
    title: "Direct PHP superglobal access detected",
    pattern: /\$_(GET|POST|REQUEST|COOKIE|FILES)\b/,
    explanation: "Raw request data may be unvalidated or bypass framework request abstractions.",
    recommendation: "Use the appropriate Magento request interface and validate/sanitize input according to its use.",
    manual: true
  },
  {
    id: "PHP.UNSAFE.DESERIALIZE",
    category: "security",
    severity: "high",
    confidence: "medium",
    title: "PHP unserialize call detected",
    pattern: /\bunserialize\s*\(/,
    explanation: "Untrusted serialized input can lead to object injection vulnerabilities.",
    recommendation: "Avoid unserializing untrusted data. If unavoidable, strictly constrain allowed classes and validate the source."
  }
];

export function analyzePhp(source: string): ReviewFinding[] {
  const findings: ReviewFinding[] = [];
  const lines = source.split(/\r?\n/);
  lines.forEach((line, index) => {
    for (const rule of rules) {
      if (rule.pattern.test(line)) {
        findings.push({
          ruleId: rule.id,
          category: rule.category,
          severity: rule.severity,
          confidence: rule.confidence,
          title: rule.title,
          line: index + 1,
          evidence: line.trim().slice(0, 300),
          explanation: rule.explanation,
          recommendation: rule.recommendation,
          requiresManualVerification: Boolean(rule.manual)
        });
      }
    }
  });
  return findings;
}
