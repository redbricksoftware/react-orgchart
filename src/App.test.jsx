import React from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import App from "./App";
import ChartContainer from "./components/ChartContainer";

vi.mock("html2canvas", () => ({ default: vi.fn() }));

// 1x1 JPEG, so jsPDF parses and embeds a real image.
const JPEG =
  "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";

beforeEach(() => window.history.pushState({}, "", "/"));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test.each([
  "Deault Chart",
  "Pan & Zoom Chart",
  "Custom Node Chart",
  "Export Chart",
  "Drap & Drop Chart",
  "Edit Chart",
  "Edit Node"
])("%s page renders the org chart", name => {
  const { container } = render(<App />);
  fireEvent.click(screen.getByText(name));
  expect(container.querySelectorAll(".oc-node").length).toBeGreaterThan(5);
});

test("adds a child node to the selected node", async () => {
  const { container } = render(<App />);
  fireEvent.click(screen.getByText("Edit Chart"));
  const before = container.querySelectorAll(".oc-node").length;
  fireEvent.click(container.querySelector("#n2"));
  fireEvent.change(screen.getByPlaceholderText("name"), { target: { value: "New Hire" } });
  fireEvent.click(screen.getByText("Add Child Nodes"));
  await waitFor(() => expect(container.querySelectorAll(".oc-node").length).toBe(before + 1));
  expect(screen.getByText("New Hire")).toBeTruthy();
});

test.each([
  [300, 200],
  [200, 300]
])("exports a %ix%i chart as a single-page PDF", async (width, height) => {
  html2canvas.mockResolvedValue({ width, height, toDataURL: () => JPEG });
  let saved;
  // jsPDF assigns save() per instance, so capture the document through its API hook.
  const addImage = jsPDF.API.addImage;
  vi.spyOn(jsPDF.API, "addImage").mockImplementation(function (...args) {
    const doc = addImage.apply(this, args);
    this.save = name => {
      saved = { name, pdf: this.output(), pages: this.getNumberOfPages(), size: this.internal.pageSize };
    };
    return doc;
  });
  const ref = React.createRef();
  render(<ChartContainer ref={ref} datasource={{ id: "a", name: "A", title: "t" }} />);
  ref.current.exportTo("team", "pdf");
  await waitFor(() => expect(saved).toBeTruthy());
  expect(saved.name).toBe("team.pdf");
  expect(saved.pdf.startsWith("%PDF-")).toBe(true);
  expect(saved.pdf).toContain("/Subtype /Image");
  expect(saved.pages).toBe(1);
  expect(Math.round(saved.size.getWidth())).toBe(width);
  expect(Math.round(saved.size.getHeight())).toBe(height);
});
