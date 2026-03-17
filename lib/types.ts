export type Severity = 'High' | 'Medium' | 'Low';

export type RiskItem = {
  id: string;
  clause: string;
  reason: string;
  severity: Severity;
  suggestion: string;
  lawReference?: string;
  matchedText?: string;
};

export type AnalyzeResponse = {
  summary: {
    documentType: string;
    overallRisk: Severity;
    issuesDetected: number;
    quickAssessment: string;
  };
  risks: RiskItem[];
};
