import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import WorkoutCard from "./WorkoutCard";

it("reports individual workout metrics and leaves missing strength metrics out", () => {
  const { rerender } = render(
    <WorkoutCard
      data={{ name: "深蹲", sets: [{ duration: 23, calories: 30, reps: 8, weight: 12.5 }] }}
    />
  );
  expect(screen.getByText("23 分钟")).toBeInTheDocument();
  expect(screen.getByText("30 千卡")).toBeInTheDocument();
  expect(screen.getByText("8 次")).toBeInTheDocument();
  expect(screen.getByText("12.5 kg")).toBeInTheDocument();
  expect(screen.queryByText("23 次")).not.toBeInTheDocument();
  expect(screen.queryByText("23 kg")).not.toBeInTheDocument();

  rerender(
    <WorkoutCard data={{ name: "慢跑", sets: [{ duration: 30, calories: 300, reps: 0 }] }} />
  );
  expect(screen.getByText("30 分钟")).toBeInTheDocument();
  expect(screen.queryByText(/ 次/)).not.toBeInTheDocument();
  expect(screen.queryByText(/ kg/)).not.toBeInTheDocument();
});
