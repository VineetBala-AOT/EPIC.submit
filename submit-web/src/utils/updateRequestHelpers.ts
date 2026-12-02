import { SubmissionPackage } from "@/models/Package";
import { UPDATE_REQUEST_STATUS } from "@/models/UpdateRequest";
import { DocumentChangeState } from "@/hooks/useDocumentChangeTracking";

export type UnaddressedSection = {
  itemTypeId: number;
  itemTypeName: string;
};

export const getUnaddressedUpdateRequestSections = (
  submissionPackage: SubmissionPackage,
  documentChanges: DocumentChangeState
): UnaddressedSection[] => {
  const openRequests = submissionPackage.update_requests.filter(
    (req) => req.status === UPDATE_REQUEST_STATUS.OPEN.value && req.active
  );

  const unaddressedSections: UnaddressedSection[] = [];

  openRequests.forEach((request) => {
    request.submission_item_types.forEach((itemTypeId) => {
      const hasNewDocuments = documentChanges[itemTypeId]?.hasNewDocuments;
      
      if (!hasNewDocuments) {
        const item = submissionPackage.items.find(
          (i) => i.type_id === itemTypeId
        );
        
        if (item) {
          unaddressedSections.push({
            itemTypeId,
            itemTypeName: item.type.name,
          });
        }
      }
    });
  });

  return unaddressedSections;
};

export const getItemTypeName = (
  itemTypeId: number,
  items: SubmissionPackage["items"]
): string => {
  const item = items.find((i) => i.type_id === itemTypeId);
  return item?.type.name || "Unknown Section";
};

export const formatUnaddressedSectionsMessage = (
  sections: UnaddressedSection[]
): string => {
  if (sections.length === 0) {
    return "";
  }

  if (sections.length === 1) {
    return `We noticed ${sections[0].itemTypeName} hasn't been updated yet. Do you still want to submit your package to the EAO?`;
  }

  const sectionNames = sections.map((s) => s.itemTypeName);
  const lastSection = sectionNames.pop();
  const otherSections = sectionNames.join(", ");

  return `We noticed ${otherSections} and ${lastSection} haven't been updated yet. Do you still want to submit your package to the EAO?`;
};

export type ReviewDecisionUpdateRequestSections = {
  /** Sections whose update request the holder has answered and staff have not yet accepted. */
  answered: string[];
  /** Sections whose update request is still open and unanswered by the holder. */
  open: string[];
};

const getSectionNames = (
  submissionPackage: SubmissionPackage,
  status: string,
): string[] => {
  const typeIds = new Set(
    submissionPackage.update_requests
      .filter((req) => req.active && req.status === status)
      .flatMap((req) => req.submission_item_types),
  );
  return Array.from(
    new Set(
      submissionPackage.items
        .filter((item) => typeIds.has(item.type_id))
        .map((item) => item.type.name),
    ),
  );
};

/**
 * Sections with update requests that must be resolved before the Management Plan
 * or IEM review decision is recorded: answered requests block the decision, and
 * open requests are withdrawn when it is confirmed.
 */
export const getReviewDecisionUpdateRequestSections = (
  submissionPackage?: SubmissionPackage,
): ReviewDecisionUpdateRequestSections => {
  if (!submissionPackage?.update_requests) {
    return { answered: [], open: [] };
  }
  return {
    answered: getSectionNames(
      submissionPackage,
      UPDATE_REQUEST_STATUS.PENDING_REVIEW.value,
    ),
    open: getSectionNames(submissionPackage, UPDATE_REQUEST_STATUS.OPEN.value),
  };
};
