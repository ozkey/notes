import {
  Badge,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from "@mui/material";
import React, { useContext, useState } from "react";
import BibleContext from "../../contexts/BibleContext";
import Stack from "@mui/material/Stack";

export const SaveOpen: React.FC = () => {
  const {
    saveNotesToFile,
    loadNotesFromFile,
    lastFileSyncDate,
    hasUnsavedChanges,
  } = useContext(BibleContext as React.Context<any>);
  const [showUnsavedDialog, setShowUnsavedDialog] = useState(false);

  const handleOpen = async () => {
    if (hasUnsavedChanges) {
      setShowUnsavedDialog(true);
      return;
    }
    await loadNotesFromFile();
  };

  // Save first; a cancelled/failed save keeps the current file open.
  const handleSaveThenOpen = async () => {
    setShowUnsavedDialog(false);
    const didSave = await saveNotesToFile();
    if (!didSave) return;
    await loadNotesFromFile();
  };

  const handleDiscardAndOpen = async () => {
    setShowUnsavedDialog(false);
    await loadNotesFromFile();
  };

  return (
    <Stack direction="row" spacing={2}>
      <Badge color="warning" variant="dot" invisible={!hasUnsavedChanges}>
        <Button variant="contained" onClick={() => saveNotesToFile()}>
          {!lastFileSyncDate && <span>New File</span>}
          {lastFileSyncDate && <span>Save</span>}
        </Button>
      </Badge>
      <Button variant="contained" onClick={handleOpen}>
        Open
      </Button>
      <Dialog
        open={showUnsavedDialog}
        onClose={() => setShowUnsavedDialog(false)}
      >
        <DialogTitle>Unsaved changes</DialogTitle>
        <DialogContent>
          <DialogContentText>
            You have unsaved changes. Save the current file before opening
            another one?
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowUnsavedDialog(false)}>Cancel</Button>
          <Button color="error" onClick={handleDiscardAndOpen}>
            Don't save
          </Button>
          <Button variant="contained" onClick={handleSaveThenOpen} autoFocus>
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
};
