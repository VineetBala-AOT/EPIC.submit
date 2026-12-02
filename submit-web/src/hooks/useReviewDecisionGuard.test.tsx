import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, render, screen, fireEvent } from "@testing-library/react";
import { ReactElement } from "react";
import { useModal } from "@/components/Shared/Modals/modalStore";
import { SubmissionPackage } from "@/models/Package";
import { UpdateRequestStatus } from "@/models/UpdateRequest";
import { getReviewDecisionUpdateRequestSections } from "@/utils/updateRequestHelpers";
import { useReviewDecisionGuard } from "./useReviewDecisionGuard";

const ITEMS = [
  { type_id: 1, type: { name: "Management Plan" } },
  { type_id: 2, type: { name: "Consultation Record" } },
  { type_id: 3, type: { name: "Supporting Documents" } },
];

const buildPackage = (
  requests: Array<{
    typeIds: number[];
    status: UpdateRequestStatus;
    active?: boolean;
  }>,
) =>
  ({
    items: ITEMS,
    update_requests: requests.map((req, index) => ({
      id: index + 1,
      submission_item_types: req.typeIds,
      status: req.status,
      active: req.active ?? true,
    })),
  }) as unknown as SubmissionPackage;

describe("getReviewDecisionUpdateRequestSections", () => {
  it("returns no sections when the package has no update requests", () => {
    expect(getReviewDecisionUpdateRequestSections(undefined)).toEqual({
      answered: [],
      open: [],
    });
    expect(getReviewDecisionUpdateRequestSections(buildPackage([]))).toEqual({
      answered: [],
      open: [],
    });
  });

  it("splits sections into answered and open, ignoring inactive requests", () => {
    const sections = getReviewDecisionUpdateRequestSections(
      buildPackage([
        { typeIds: [3], status: "PENDING_REVIEW" },
        { typeIds: [2], status: "OPEN" },
        { typeIds: [1], status: "OPEN", active: false },
        { typeIds: [1], status: "ACCEPTED", active: false },
      ]),
    );

    expect(sections).toEqual({
      answered: ["Supporting Documents"],
      open: ["Consultation Record"],
    });
  });
});

describe("useReviewDecisionGuard", () => {
  beforeEach(() => {
    useModal.setState({ isOpen: false, modalContent: null });
  });

  const renderModal = () =>
    render(useModal.getState().modalContent as ReactElement);

  it("records the decision straight away when nothing is open or waiting", () => {
    const recordDecision = vi.fn();
    const { result } = renderHook(() => useReviewDecisionGuard());

    result.current(buildPackage([]), recordDecision);

    expect(recordDecision).toHaveBeenCalledTimes(1);
    expect(useModal.getState().isOpen).toBe(false);
  });

  it("blocks the decision while an answered request waits, even with open requests", () => {
    const recordDecision = vi.fn();
    const onBlockedClose = vi.fn();
    const { result } = renderHook(() =>
      useReviewDecisionGuard({ onBlockedClose }),
    );

    result.current(
      buildPackage([
        { typeIds: [3], status: "PENDING_REVIEW" },
        { typeIds: [2], status: "OPEN" },
      ]),
      recordDecision,
    );

    renderModal();
    expect(
      screen.getByText("Resolve Update Requests to Proceed"),
    ).toBeInTheDocument();
    expect(screen.getByText("Supporting Documents")).toBeInTheDocument();
    expect(screen.queryByText("Consultation Record")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(recordDecision).not.toHaveBeenCalled();
    expect(onBlockedClose).toHaveBeenCalledTimes(1);
    expect(useModal.getState().isOpen).toBe(false);
  });

  it("warns about open requests and records the decision on confirm", () => {
    const recordDecision = vi.fn();
    const { result } = renderHook(() => useReviewDecisionGuard());

    result.current(
      buildPackage([{ typeIds: [2, 3], status: "OPEN" }]),
      recordDecision,
    );

    renderModal();
    expect(
      screen.getByText(/Recording this decision will withdraw the update requests/),
    ).toBeInTheDocument();
    expect(screen.getByText("Consultation Record")).toBeInTheDocument();
    expect(screen.getByText("Supporting Documents")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Confirm Decision" }));
    expect(recordDecision).toHaveBeenCalledTimes(1);
  });

  it("does not record the decision when the withdraw warning is cancelled", () => {
    const recordDecision = vi.fn();
    const { result } = renderHook(() => useReviewDecisionGuard());

    result.current(buildPackage([{ typeIds: [2], status: "OPEN" }]), recordDecision);

    renderModal();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(recordDecision).not.toHaveBeenCalled();
  });
});
