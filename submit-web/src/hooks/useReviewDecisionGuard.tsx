import { useCallback } from "react";
import { useModal } from "@/components/Shared/Modals/modalStore";
import AcceptUpdatesBeforeDecisionModal from "@/components/App/Submission/Modals/AcceptUpdatesBeforeDecisionModal";
import WithdrawUpdateRequestsDecisionModal from "@/components/App/Submission/Modals/WithdrawUpdateRequestsDecisionModal";
import { SubmissionPackage } from "@/models/Package";
import { getReviewDecisionUpdateRequestSections } from "@/utils/updateRequestHelpers";

/**
 * Guards the manager's Management Plan / IEM review decision against the package's
 * update requests:
 * - an answered request (Updated) blocks the decision until staff accept it;
 * - otherwise open requests (Update Requested) are listed in a confirmation that
 *   withdraws them when the decision is confirmed;
 * - with neither, the decision is recorded straight away.
 */
export const useReviewDecisionGuard = ({
  onBlockedClose,
}: {
  /** Called when the manager closes the blocking warning (e.g. return to the package page). */
  onBlockedClose?: () => void;
} = {}) => {
  const { setOpen } = useModal();

  return useCallback(
    (
      submissionPackage: SubmissionPackage | undefined,
      recordDecision: () => void,
    ) => {
      const { answered, open } =
        getReviewDecisionUpdateRequestSections(submissionPackage);

      if (answered.length > 0) {
        setOpen(
          <AcceptUpdatesBeforeDecisionModal
            answeredRequestSectionNames={answered}
            onClose={onBlockedClose}
          />,
        );
        return;
      }

      if (open.length > 0) {
        setOpen(
          <WithdrawUpdateRequestsDecisionModal
            openRequestSectionNames={open}
            onConfirm={recordDecision}
          />,
        );
        return;
      }

      recordDecision();
    },
    [setOpen, onBlockedClose],
  );
};
