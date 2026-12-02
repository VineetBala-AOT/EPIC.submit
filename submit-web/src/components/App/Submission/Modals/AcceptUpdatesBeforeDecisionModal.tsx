import {
  Box,
  Typography,
  DialogActions,
  DialogContent,
  DialogTitle,
  Button,
  IconButton,
  Divider,
} from "@mui/material";
import WarningBox from "@/components/Shared/Layouts/WarningBox";
import WarningAmberOutlinedIcon from "@mui/icons-material/WarningAmberOutlined";
import CloseIcon from "@mui/icons-material/Close";
import { BCDesignTokens } from "epic.theme";
import { useModal } from "@/components/Shared/Modals/modalStore";
import { modalStyle } from "@/components/Shared/Modals/constants";

type AcceptUpdatesBeforeDecisionModalProps = {
  /** Called when the manager closes the warning (e.g. return to the package page). */
  onClose?: () => void;
  answeredRequestSectionNames: string[];
};

/**
 * Blocks the Management Plan / IEM review decision while the holder's answered
 * update requests are waiting to be accepted.
 */
const AcceptUpdatesBeforeDecisionModal = ({
  onClose,
  answeredRequestSectionNames,
}: AcceptUpdatesBeforeDecisionModalProps) => {
  const { setClose } = useModal();

  const handleClose = () => {
    onClose?.();
    setClose();
  };

  return (
    <Box sx={modalStyle}>
      <Box sx={{ display: "flex", justifyContent: "space-between" }}>
        <DialogTitle>Resolve Update Requests to Proceed</DialogTitle>
        <IconButton onClick={handleClose}>
          <CloseIcon />
        </IconButton>
      </Box>
      <Divider />
      <DialogContent>
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            gap: 2,
            width: "520px",
          }}
        >
          <WarningBox sx={{ p: 1.5 }}>
            <Box sx={{ display: "flex", gap: 1.5 }}>
              <WarningAmberOutlinedIcon
                sx={{ color: BCDesignTokens.supportBorderColorWarning }}
              />
              <Box sx={{ width: "100%" }}>
                <Typography variant="body2">
                  This decision cannot be recorded until the holder&apos;s
                  updates are accepted. Accept the updates in these sections:
                </Typography>
                <Box
                  component="ul"
                  sx={{
                    mt: 1,
                    mb: 1,
                    pl: 2,
                    "& li": {
                      mb: 0.5,
                    },
                  }}
                >
                  {answeredRequestSectionNames.map((sectionName) => (
                    <li key={sectionName}>
                      <Typography variant="body2">{sectionName}</Typography>
                    </li>
                  ))}
                </Box>
              </Box>
            </Box>
          </WarningBox>
        </Box>
      </DialogContent>
      <Divider />
      <DialogActions sx={{ padding: "1rem" }}>
        <Button variant="contained" onClick={handleClose} color="primary">
          Close
        </Button>
      </DialogActions>
    </Box>
  );
};

export default AcceptUpdatesBeforeDecisionModal;
