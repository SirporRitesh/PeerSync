// Accepts files dragged anywhere over its content
import React, { useRef, useState } from 'react';
import { Box, Typography } from '@mui/material';
import { accent, accentTint } from './tokens';

const hasFiles = (e) => Array.from(e.dataTransfer?.types || []).includes('Files');

export default function DropZone({ onFiles, disabled, children, sx }) {
  const [over, setOver] = useState(false);
  const depth = useRef(0); // enter and leave also fire for every child

  const leave = () => {
    depth.current = 0;
    setOver(false);
  };

  return (
    <Box
      onDragEnter={(e) => {
        if (disabled || !hasFiles(e)) return;
        e.stopPropagation();
        depth.current += 1;
        setOver(true);
      }}
      onDragOver={(e) => {
        if (disabled || !hasFiles(e)) return;
        e.preventDefault();
        e.stopPropagation();
      }}
      onDragLeave={(e) => {
        if (disabled || !hasFiles(e)) return;
        e.stopPropagation();
        depth.current -= 1;
        if (depth.current <= 0) leave();
      }}
      onDrop={(e) => {
        if (disabled || !e.dataTransfer?.files.length) return;
        e.preventDefault();
        e.stopPropagation(); // a drop on the thread belongs to the thread only
        leave();
        onFiles(e.dataTransfer.files);
      }}
      sx={sx}
    >
      {children}
      {over && (
        <Box sx={{ position: 'absolute', inset: 8, zIndex: 10, display: 'grid', placeItems: 'center', pointerEvents: 'none', border: `2px dashed ${accent}`, borderRadius: '12px', bgcolor: accentTint }}>
          <Typography sx={{ fontWeight: 700, color: accent }}>Drop files to attach</Typography>
        </Box>
      )}
    </Box>
  );
}
