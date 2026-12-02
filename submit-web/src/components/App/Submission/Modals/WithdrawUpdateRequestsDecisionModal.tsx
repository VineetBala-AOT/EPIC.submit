import { Box, List, ListItem, Typography } from "@mui/material";
import WarningAmberOutlinedIcon from "@mui/icons-material/WarningAmberOutlined";
import { BCDesignTokens } from "epic.theme";
import WarningBox from "@/components/Shared/Layouts/WarningBox";
import ConfirmationModal from "@/components/Shared/Modals/ConfirmationModal";

type WithdrawUpdateRequestsDecisionModalProps = {
  onConfirm: () => void;
  openRequestSectionNames: string[];
};

/**
 * Confirms the Management Plan / IEM review decision when update requests are
 * still open and unanswered: confirming withdraws them.
 */
const WithdrawUpdateRequestsDecisionModal = ({
  onConfirm,
  openRequestSectionNames,
}: WithdrawUpdateRequestsDecisionModalProps) => {
  return (
    <ConfirmationModal
      title="Record Review Decision"
      onConfirm={onConfirm}
      confirmText="Confirm Decision"
      cancelText="Cancel"
      description={
        <Box sx={{ width: { xs: "100%", sm: "520px" } }}>
          <WarningBox sx={{ p: 1.5 }}>
            <Box sx={{ display: "flex", gap: 1.5 }}>
              <WarningAmberOutlinedIcon
                sx={{ color: BCDesignTokens.supportBorderColorWarning }}
              />
              <Box>
                <Typography variant="body1" sx={{ fontWeight: 700 }}>
                  Open Update Requests
                </Typography>
                <Typography variant="body2">
                  Recording this decision will withdraw the update requests for
                  these sections, and the holder will no longer be able to
                  submit documents for them.
                </Typography>
                <List sx={{ listStyleType: "disc", pl: 4, py: 0 }}>
                  {openRequestSectionNames.map((sectionName) => (
                    <ListItem
                      key={sectionName}
                      sx={{ display: "list-item", p: 0, fontWeight: 700 }}
                    >
                      {sectionName}
                    </ListItem>
                  ))}
                </List>
              </Box>
            </Box>
          </WarningBox>
        </Box>
      }
    />
  );
};

export default WithdrawUpdateRequestsDecisionModal;
