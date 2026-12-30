import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { Funnel } from "./Funnel";

afterEach(cleanup);

test("Funnel labels each current stage with its exact value", () => {
  render(
    <Funnel
      stages={[
        { stage: "new", value_cents: 10000 },
        { stage: "qualified", value_cents: 2500 },
      ]}
    />,
  );
  expect(screen.getByText("New")).toBeTruthy();
  expect(screen.getByText("$100.00")).toBeTruthy();
  expect(screen.getByText("Qualified")).toBeTruthy();
  expect(screen.getByText("$25.00")).toBeTruthy();
});

test("Funnel renders an empty stage set", () => {
  const { container } = render(<Funnel stages={[]} />);
  expect(container.querySelector("svg")).toBeTruthy();
});
