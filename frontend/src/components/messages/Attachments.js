// The files on a message: image previews that open full size, and download cards for the rest
import React, { useState } from 'react';
import { Box, ButtonBase, Dialog, IconButton } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import InsertDriveFileOutlinedIcon from '@mui/icons-material/InsertDriveFileOutlined';
import { fileUrl, formatSize, isImage } from '../../utils/files';
import { accent, hairline, muted, surface } from './tokens';

export default function Attachments({ attachments }) {
  const [shown, setShown] = useState(null); // the picture in the lightbox
  if (!attachments?.length) return null;

  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 0.75 }}>
      {attachments.map((file) =>
        isImage(file) ? (
          <ButtonBase
            key={file.url}
            data-testid="attachment-image"
            aria-label={`Open ${file.name}`}
            onClick={() => setShown(file)}
            sx={{ borderRadius: '10px', overflow: 'hidden', border: `1px solid ${hairline}`, maxWidth: '100%' }}
          >
            <img
              src={fileUrl(file.url)}
              alt={file.name}
              style={{ display: 'block', maxWidth: 'min(320px, 100%)', maxHeight: 240, minWidth: 48, minHeight: 48, objectFit: 'cover' }}
            />
          </ButtonBase>
        ) : (
          <Box
            key={file.url}
            component="a"
            data-testid="attachment-file"
            href={fileUrl(file.url)}
            download={file.name}
            rel="noreferrer"
            sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.25, py: 1, width: 260, maxWidth: '100%', color: 'text.primary', textDecoration: 'none', bgcolor: surface, border: `1px solid ${hairline}`, borderRadius: '10px', '&:hover': { borderColor: accent } }}
          >
            {/* The name comes first for screen readers; the icon is moved before it visually */}
            <Box component="span" sx={{ minWidth: 0, flexGrow: 1, order: 1 }}>
              <Box component="span" sx={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {file.name}
              </Box>
              <Box component="span" sx={{ display: 'block', fontSize: '0.72rem', color: muted }}>{formatSize(file.size)}</Box>
            </Box>
            <InsertDriveFileOutlinedIcon sx={{ color: accent, order: 0 }} />
            <FileDownloadOutlinedIcon sx={{ fontSize: 18, color: muted, order: 2 }} />
          </Box>
        )
      )}

      <Dialog
        open={Boolean(shown)}
        onClose={() => setShown(null)}
        maxWidth={false}
        data-testid="lightbox"
        PaperProps={{ sx: { bgcolor: 'transparent', boxShadow: 'none', backgroundImage: 'none' } }}
      >
        {shown && (
          <>
            <IconButton
              aria-label="Close preview"
              onClick={() => setShown(null)}
              sx={{ position: 'fixed', top: 12, right: 12, color: '#FFFFFF', bgcolor: 'rgba(0,0,0,0.5)', '&:hover': { bgcolor: 'rgba(0,0,0,0.7)' } }}
            >
              <CloseIcon />
            </IconButton>
            <img src={fileUrl(shown.url)} alt={shown.name} style={{ display: 'block', maxWidth: '90vw', maxHeight: '85vh' }} />
          </>
        )}
      </Dialog>
    </Box>
  );
}
