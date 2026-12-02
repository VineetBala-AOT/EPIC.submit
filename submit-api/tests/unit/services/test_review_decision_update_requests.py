"""Unit tests for resolving update requests when the Management Plan or IEM review decision is recorded.

An answered request (PENDING_REVIEW) must be accepted before the decision can be recorded, so the
decision is refused. Unanswered requests (OPEN) are withdrawn when the decision is recorded. The staff
recommendation and the consultation record check are not affected.
"""
from unittest.mock import Mock, patch

import pytest

from submit_api.exceptions import BadRequestError
from submit_api.models.item_type import SubmissionItemType
from submit_api.models.submission_review import SubmissionReviewStatus
from submit_api.models.update_request import UpdateRequestStatus
from submit_api.services.submission_review_service import SubmissionReviewService


MP_FORM_TYPE_ID = 1
CONSULTATION_RECORD_TYPE_ID = 2
SUPPORTING_DOCS_TYPE_ID = 3


@pytest.fixture(autouse=True)
def _mock_current_app():
    """Patch current_app so the service's logger calls work without an app context."""
    with patch("submit_api.services.submission_review_service.current_app", new=Mock()):
        yield


def _item(type_id, type_name):
    """Build a mock package item of the given type."""
    item = Mock()
    item.id = type_id
    item.type_id = type_id
    item.type.name = type_name
    return item


def _update_request(type_ids, status):
    """Build a mock active update request covering the given section type ids."""
    request = Mock()
    request.id = type_ids[0]
    request.submission_item_types = type_ids
    request.status = status
    request.active = True
    return request


def _package(update_requests):
    """Build a mock Management Plan package with three sections and the given active update requests."""
    package = Mock()
    package.id = 1
    package.items = [
        _item(MP_FORM_TYPE_ID, SubmissionItemType.MANAGEMENT_PLAN_FORM.value),
        _item(CONSULTATION_RECORD_TYPE_ID, SubmissionItemType.CONSULTATION_RECORD.value),
        _item(SUPPORTING_DOCS_TYPE_ID, "Supporting Documents"),
    ]
    package.update_requests = update_requests
    return package


def _decision_item(package, type_name=SubmissionItemType.MANAGEMENT_PLAN_FORM.value):
    """Return the package item the decision is recorded on."""
    return next(item for item in package.items if item.type.name == type_name)


class TestResolveUpdateRequestsForDecision:
    """Tests for SubmissionReviewService._resolve_update_requests_for_decision."""

    @pytest.mark.parametrize("status", [
        SubmissionReviewStatus.APPROVED.value,
        SubmissionReviewStatus.REJECTED.value,
        SubmissionReviewStatus.REVISION_REQUIRED.value,
    ])
    def test_answered_request_refuses_decision(self, status):
        """An answered request blocks every decision and lists its section; nothing is withdrawn."""
        answered = _update_request([SUPPORTING_DOCS_TYPE_ID], UpdateRequestStatus.PENDING_REVIEW.value)
        unanswered = _update_request([CONSULTATION_RECORD_TYPE_ID], UpdateRequestStatus.OPEN.value)
        package = _package([answered, unanswered])

        with pytest.raises(BadRequestError) as err:
            SubmissionReviewService._resolve_update_requests_for_decision(
                _decision_item(package), package, status, Mock())

        assert "Supporting Documents" in err.value.description
        assert SubmissionItemType.CONSULTATION_RECORD.value not in err.value.description
        assert unanswered.status == UpdateRequestStatus.OPEN.value
        assert unanswered.active is True

    def test_unanswered_requests_are_withdrawn(self):
        """Unanswered requests in any section are withdrawn when the decision is recorded."""
        first = _update_request([SUPPORTING_DOCS_TYPE_ID], UpdateRequestStatus.OPEN.value)
        second = _update_request([CONSULTATION_RECORD_TYPE_ID], UpdateRequestStatus.OPEN.value)
        package = _package([first, second])
        session = Mock()

        SubmissionReviewService._resolve_update_requests_for_decision(
            _decision_item(package), package, SubmissionReviewStatus.APPROVED.value, session)

        for request in (first, second):
            assert request.status == UpdateRequestStatus.CLOSED.value
            assert request.active is False
        session.flush.assert_called_once()

    def test_no_requests_proceeds(self):
        """With no open or answered requests the decision proceeds unchanged."""
        package = _package([])

        SubmissionReviewService._resolve_update_requests_for_decision(
            _decision_item(package), package, SubmissionReviewStatus.APPROVED.value, Mock())

    def test_iem_decision_is_checked(self):
        """The IEM review decision applies the same rule."""
        answered = _update_request([SUPPORTING_DOCS_TYPE_ID], UpdateRequestStatus.PENDING_REVIEW.value)
        package = _package([answered])
        iem_item = _item(MP_FORM_TYPE_ID, SubmissionItemType.IEM.value)

        with pytest.raises(BadRequestError):
            SubmissionReviewService._resolve_update_requests_for_decision(
                iem_item, package, SubmissionReviewStatus.REJECTED.value, Mock())

    @pytest.mark.parametrize("status", [None, SubmissionReviewStatus.PENDING_MANAGER_REVIEW.value])
    def test_recommendation_or_save_is_not_checked(self, status):
        """Saving the review or sending the recommendation leaves update requests alone."""
        answered = _update_request([SUPPORTING_DOCS_TYPE_ID], UpdateRequestStatus.PENDING_REVIEW.value)
        unanswered = _update_request([CONSULTATION_RECORD_TYPE_ID], UpdateRequestStatus.OPEN.value)
        package = _package([answered, unanswered])

        SubmissionReviewService._resolve_update_requests_for_decision(
            _decision_item(package), package, status, Mock())

        assert unanswered.status == UpdateRequestStatus.OPEN.value
        assert unanswered.active is True

    def test_consultation_record_decision_is_not_checked(self):
        """The consultation record check decision leaves update requests alone."""
        answered = _update_request([SUPPORTING_DOCS_TYPE_ID], UpdateRequestStatus.PENDING_REVIEW.value)
        unanswered = _update_request([MP_FORM_TYPE_ID], UpdateRequestStatus.OPEN.value)
        package = _package([answered, unanswered])
        cr_item = _decision_item(package, SubmissionItemType.CONSULTATION_RECORD.value)

        SubmissionReviewService._resolve_update_requests_for_decision(
            cr_item, package, SubmissionReviewStatus.APPROVED.value, Mock())

        assert unanswered.status == UpdateRequestStatus.OPEN.value
        assert unanswered.active is True
