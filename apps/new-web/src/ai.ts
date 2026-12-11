export type ResearchRequest = {
  action:
    | "explain-paper"
    | "summarize-section"
    | "explain-equation"
    | "analyze-figure"
    | "compare-papers"
    | "ask";
  paperIds: string[];
  question: string;
  selectedText?: string;
};
export interface ResearchAssistantAdapter {
  configured: boolean;
  ask(
    request: ResearchRequest,
    signal: AbortSignal,
  ): Promise<{ answer: string; sources: { paperId: string; page: number }[] }>;
}
export const unconfiguredAssistant: ResearchAssistantAdapter = {
  configured: false,
  async ask() {
    throw Error(
      "No AI provider is configured. Your papers have not been sent to an external service.",
    );
  },
};
