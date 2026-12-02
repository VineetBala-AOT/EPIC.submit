import {
  getSubmissionItemForStaffQueryOptions,
  SaveReviewRequestBody,
  useSaveSubmissionReview,
} from "@/hooks/api/useItems";
import { useReviewDecisionGuard } from "@/hooks/useReviewDecisionGuard";
import { Grid } from "@mui/material";
import { useNavigate, useParams } from "@tanstack/react-router";
import { useFormContext } from "react-hook-form";
import { useMemo, useState } from "react";
import { LoadingButton } from "@/components/Shared/LoadingButton";
import {
  SUBMISSION_REVIEW_ENTRY_TYPE,
  SUBMISSION_REVIEW_STATUS,
} from "@/models/SubmissionReview";
import { isAxiosError } from "axios";
import { notify } from "@/components/Shared/Snackbar/snackbarStore";
import { useQueryClient } from "@tanstack/react-query";
import { SubmissionItem } from "@/models/SubmissionItem";
import { When } from "react-if";
import { useAccount } from "@/store/accountStore";
import {
  checkIfManager,
  checkIfStaff,
} from "@/components/Shared/PermissionGate/utils";
import { managementPlanReviewSchema, DropdownOptions } from "./constants";
import { UnfinishedUploadsCheck } from "@/components/Shared/UnfinishedUploadsCheck";
import { useGetStaffSubmissionPackage } from "@/hooks/api/usePackages";

export default function ActionButtons() {
  const {
    projectId,
    submissionPackageId,
    submissionId: submissionItemId,
  } = useParams({
    from: "/staff/_staffLayout/projects/$projectId/_projectLayout/submission-packages/$submissionPackageId/_submissionLayout/submissions/$submissionId",
  });

  const queryClient = useQueryClient();
  const submissionItem = queryClient.getQueryData<SubmissionItem>(
    getSubmissionItemForStaffQueryOptions({ itemId: Number(submissionItemId) })
      .queryKey,
  );
  const submissionReview = submissionItem?.review;

  const { roles } = useAccount();
  const isStaff = checkIfStaff(roles);
  const isManager = checkIfManager(roles);

  const { refetch } = useGetStaffSubmissionPackage({
    packageId: submissionPackageId,
  });

  const { mutateAsync: saveSubmissionReview } = useSaveSubmissionReview({
    itemId: Number(submissionItemId),
    packageId: Number(submissionPackageId),
    accountProjectId: Number(projectId),
  });
  const [isSavingAndClosing, setIsSavingAndClosing] = useState(false);
  const [isSendingToManager, setIsSendingToManager] = useState(false);
  const [isCompletingReview, setIsCompletingReview] = useState(false);

  const isLoading =
    isSavingAndClosing || isSendingToManager || isCompletingReview;

  const {
    getValues,
    trigger,
    formState: { dirtyFields },
  } = useFormContext();
  const isDirty = Object.keys(dirtyFields).length > 0;

  const navigate = useNavigate();
  const guardReviewDecision = useReviewDecisionGuard({
    onBlockedClose: () =>
      navigate({
        to: `/staff/projects/${projectId}/submission-packages/${submissionPackageId}`,
      }),
  });

  const handleSaveAndClose = async () => {
    if (!isDirty || isSaveDisabled) {
      navigate({
        to: `/staff/projects/${projectId}/submission-packages/${submissionPackageId}`,
      });
      return;
    }
    const validateAtKey = isStaff ? "staff" : "manager";
    const data = getValues();
    try {
      const decisionData = managementPlanReviewSchema.validateSyncAt(
        validateAtKey,
        data,
      );
      const requestBody = {
        form_answers: {
          ...decisionData,
        },
        type: isStaff
          ? SUBMISSION_REVIEW_ENTRY_TYPE.STAFF_RECOMMENDATION
          : SUBMISSION_REVIEW_ENTRY_TYPE.MANAGER_CONFIRMATION,
      };
      setIsSavingAndClosing(true);
      await saveSubmissionReview(requestBody);
      await refetch();
      setIsSavingAndClosing(false);
      notify.success("Review saved successfully");
      navigate({
        to: `/staff/projects/${projectId}/submission-packages/${submissionPackageId}`,
      });
    } catch (error) {
      trigger();
      setIsSavingAndClosing(false);
      if (isAxiosError(error)) {
        notify.error("Failed to save review");
      }
    }
  };

  const handleSendToManager = async () => {
    try {
      setIsSendingToManager(true);
      const staffDecision = managementPlanReviewSchema.validateSyncAt(
        "staff",
        getValues(),
      );

      const requestBody = {
        status: SUBMISSION_REVIEW_STATUS.PENDING_MANAGER_REVIEW,
        form_answers: {
          ...staffDecision,
        },
        type: SUBMISSION_REVIEW_ENTRY_TYPE.STAFF_RECOMMENDATION,
      };
      await saveSubmissionReview(requestBody);
      await refetch();
      setIsSendingToManager(false);
      notify.success("Recommendation sent to manager");
    } catch (error) {
      setIsSendingToManager(false);
      trigger();
      if (isAxiosError(error)) {
        notify.error("Failed to send recommendations to manager");
      }
    }
  };

  const recordDecision = async (requestBody: SaveReviewRequestBody) => {
    try {
      setIsCompletingReview(true);
      await saveSubmissionReview(requestBody);
      setIsCompletingReview(false);
      notify.success("Review was completed");
    } catch (error) {
      setIsCompletingReview(false);
      if (isAxiosError(error)) {
        notify.error(
          error.response?.data?.message ?? "Failed to complete review",
        );
      }
    }
  };

  const handleCompletingReview = async () => {
    let requestBody: SaveReviewRequestBody;
    try {
      const managerDecision = managementPlanReviewSchema.validateSyncAt(
        "manager",
        getValues(),
      );

      const passed = [
        DropdownOptions.YES.value,
        DropdownOptions.YES_DEFAULT.value,
      ].includes(managerDecision.passedReview);
      const revisionRequired =
        managerDecision.passedReview ===
        DropdownOptions.REVISION_REQUIRED.value;

      requestBody = {
        status: revisionRequired
          ? SUBMISSION_REVIEW_STATUS.REVISION_REQUIRED
          : passed
            ? SUBMISSION_REVIEW_STATUS.APPROVED
            : SUBMISSION_REVIEW_STATUS.REJECTED,
        form_answers: {
          ...managerDecision,
        },
        type: SUBMISSION_REVIEW_ENTRY_TYPE.MANAGER_CONFIRMATION,
      };
    } catch {
      trigger();
      return;
    }

    // Re-read the package so the check uses the latest update requests.
    setIsCompletingReview(true);
    const { data: submissionPackage } = await refetch();
    setIsCompletingReview(false);
    guardReviewDecision(submissionPackage, () => recordDecision(requestBody));
  };

  const isSaveDisabled = useMemo(() => {
    if (!submissionReview) {
      return false;
    }
    if (
      [
        SUBMISSION_REVIEW_STATUS.REJECTED,
        SUBMISSION_REVIEW_STATUS.APPROVED,
        SUBMISSION_REVIEW_STATUS.REVISION_REQUIRED,
      ].includes(submissionReview.status)
    ) {
      return true;
    }

    if (isStaff) {
      return (
        submissionReview.status ===
        SUBMISSION_REVIEW_STATUS.PENDING_MANAGER_REVIEW
      );
    }
    return false;
  }, [isStaff, submissionReview]);

  return (
    <Grid container spacing={2} size={12} sx={{
      mt: "2em"
    }}>
      <When condition={isStaff || isManager}>
        <Grid
          size={{
            xs: 12,
            sm: "auto"
          }}>
          <UnfinishedUploadsCheck>
            <LoadingButton
              color="secondary"
              onClick={handleSaveAndClose}
              disabled={isLoading}
              loading={isSavingAndClosing}
            >
              Save & Exit
            </LoadingButton>
          </UnfinishedUploadsCheck>
        </Grid>
      </When>
      <When condition={isStaff}>
        <Grid
          size={{
            xs: 12,
            sm: "auto"
          }}>
          <UnfinishedUploadsCheck>
            <LoadingButton
              disabled={isLoading || isSaveDisabled}
              loading={isSendingToManager}
              onClick={handleSendToManager}
            >
              Send Recommendations to Manager
            </LoadingButton>
          </UnfinishedUploadsCheck>
        </Grid>
      </When>
      <When condition={isManager}>
        <Grid
          size={{
            xs: 12,
            sm: "auto"
          }}>
          <UnfinishedUploadsCheck>
            <LoadingButton
              disabled={isLoading || isSaveDisabled}
              loading={isCompletingReview}
              onClick={handleCompletingReview}
            >
              Complete Review
            </LoadingButton>
          </UnfinishedUploadsCheck>
        </Grid>
      </When>
    </Grid>
  );
}
