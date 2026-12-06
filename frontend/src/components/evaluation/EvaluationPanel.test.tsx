import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { EvaluationPanel } from "@/components/evaluation/EvaluationPanel";
import { isQuestionFollowUp } from "@/types";

describe("EvaluationPanel", () => {
  it("renders score, strengths, weaknesses, missing concepts, improvements, and better example", () => {
    render(
      <EvaluationPanel
        data={{
          score: 78.5,
          feedback: "Solid structure with clear technical ownership.",
          strengths: ["Clear REST boundary"],
          weaknesses: ["Missing load numbers"],
          missingConcepts: ["Rate limiting"],
          improvements: ["Add p99 latency metrics"],
          betterExample: "We reduced p99 latency by 40% via caching.",
          evaluationStatus: "COMPLETED",
        }}
      />,
    );

    expect(screen.getByText("79")).toBeInTheDocument();
    expect(screen.getByText("Very Good")).toBeInTheDocument();
    expect(screen.getByText("Solid structure with clear technical ownership.")).toBeInTheDocument();
    expect(screen.getByText("Clear REST boundary")).toBeInTheDocument();
    expect(screen.getByText("Missing load numbers")).toBeInTheDocument();
    expect(screen.getByText("Rate limiting")).toBeInTheDocument();
    expect(screen.getByText("Add p99 latency metrics")).toBeInTheDocument();
    expect(screen.getByText("We reduced p99 latency by 40% via caching.")).toBeInTheDocument();
  });

  it("handles FAILED evaluationStatus gracefully without crashing", () => {
    render(
      <EvaluationPanel
        data={{
          score: null,
          evaluationStatus: "FAILED",
        }}
      />,
    );

    expect(screen.getByText("Answer saved, AI evaluation unavailable")).toBeInTheDocument();
  });

  it("handles PENDING evaluationStatus and renders optional criteria dimensions + provisional badge", () => {
    const { rerender } = render(
      <EvaluationPanel
        data={{
          score: null,
          evaluationStatus: "PENDING",
        }}
      />,
    );
    expect(screen.getByText("Answer recorded — evaluation pending")).toBeInTheDocument();

    rerender(
      <EvaluationPanel
        provisional
        data={{
          score: 82,
          feedback: "Clear design walkthrough.",
          strengths: ["Good partitioning"],
          improvements: ["Discuss failover"],
          evaluationStatus: "COMPLETED",
          criteria: {
            correctness: 4.5,
            clarity: 4.0,
            completeness: 4.0,
          },
        }}
      />,
    );
    expect(screen.getByText("Provisional feedback · Finalized in report")).toBeInTheDocument();
    expect(screen.getByText("Evaluation dimensions")).toBeInTheDocument();
    expect(screen.getByText("Technical correctness")).toBeInTheDocument();
    expect(screen.getByText("4.5 / 5")).toBeInTheDocument();
  });
});

describe("isQuestionFollowUp", () => {
  it("supports both Jackson followUp and contract isFollowUp fields", () => {
    expect(isQuestionFollowUp({ followUp: true })).toBe(true);
    expect(isQuestionFollowUp({ isFollowUp: true })).toBe(true);
    expect(isQuestionFollowUp({ followUp: false })).toBe(false);
    expect(isQuestionFollowUp(null)).toBe(false);
  });
});
