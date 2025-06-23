// frontend/src/components/LeaveWorkspaceModal.js
import React, { useState } from 'react';
import {
    Dialog, DialogTitle, DialogContent, DialogActions, Button,
    Typography, Select, MenuItem, FormControl, InputLabel, Link as MuiLink
} from '@mui/material';
import { useNavigate } from 'react-router-dom'; // If navigating to create/join pages

export default function LeaveWorkspaceModal({ isOpen, onClose, otherWorkspaces, selectWorkspace }) {
    const [selectedNextWorkspace, setSelectedNextWorkspace] = useState(otherWorkspaces.length > 0 ? otherWorkspaces[0]._id : '');
    const navigate = useNavigate(); // If needed

    const handleSwitchWorkspace = () => {
        if (selectedNextWorkspace) {
            selectWorkspace(selectedNextWorkspace); // Call context function
        }
        onClose();
    };

    const handleCreate = () => {
         console.log("Navigate to Create Workspace flow");
         // navigate('/create-workspace'); // Or open a create modal
         onClose();
    };

    const handleJoin = () => {
         console.log("Open Join Workspace flow");
         // Open join modal or navigate
         onClose();
    };

    return (
        <Dialog open={isOpen} onClose={onClose}>
            <DialogTitle>Workspace Left</DialogTitle>
            <DialogContent>
                {otherWorkspaces.length > 0 ? (
                    // Scenario 1: User has other workspaces
                    <>
                        <Typography gutterBottom>
                            You’re no longer a part of the previous workspace.
                            Choose another workspace to switch to:
                        </Typography>
                        <FormControl fullWidth sx={{ mt: 2 }}>
                            <InputLabel id="switch-workspace-label">Switch to...</InputLabel>
                            <Select
                                labelId="switch-workspace-label"
                                id="switch-workspace-select"
                                value={selectedNextWorkspace}
                                label="Switch to..."
                                onChange={(e) => setSelectedNextWorkspace(e.target.value)}
                            >
                                {otherWorkspaces.map(ws => (
                                    <MenuItem key={ws._id} value={ws._id}>
                                        {ws.name}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    </>
                ) : (
                    // Scenario 2: User has no other workspaces
                    <Typography>
                        You’re not part of any workspaces right now.
                        Start a new one or join an existing workspace.
                    </Typography>
                )}
            </DialogContent>
            <DialogActions sx={{ justifyContent: 'space-between', px: 3, pb: 2 }}>
                {otherWorkspaces.length > 0 ? (
                    <>
                        <MuiLink component="button" variant="body2" onClick={handleJoin}>
                            Or join/create a new workspace
                        </MuiLink>
                        <Button variant="contained" onClick={handleSwitchWorkspace} disabled={!selectedNextWorkspace}>
                            Go to Workspace
                        </Button>
                    </>
                ) : (
                    <>
                        <Button variant="outlined" onClick={handleJoin}>Join with invite code</Button>
                        <Button variant="contained" onClick={handleCreate}>Create Workspace</Button>
                    </>
                )}
            </DialogActions>
        </Dialog>
    );
}