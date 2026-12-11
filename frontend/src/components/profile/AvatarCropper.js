// A square crop of a chosen picture: drag to move it, slide to zoom
import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Box, Slider, Typography } from '@mui/material';

const VIEW = 200;
const OUTPUT = 256;

const AvatarCropper = forwardRef(function AvatarCropper({ file }, ref) {
  const [url, setUrl] = useState(null);
  const [size, setSize] = useState(null); // the picture's natural size
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 }); // from centred, in preview pixels
  const imageRef = useRef(null);
  const drag = useRef(null);

  useEffect(() => {
    const next = URL.createObjectURL(file);
    setUrl(next);
    setSize(null);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    return () => URL.revokeObjectURL(next);
  }, [file]);

  // The picture always covers the square
  const scale = size ? (VIEW / Math.min(size.width, size.height)) * zoom : 1;
  const clamp = (value, length) => {
    const slack = Math.max(0, (length * scale - VIEW) / 2);
    return Math.min(slack, Math.max(-slack, value));
  };
  const x = size ? clamp(offset.x, size.width) : 0;
  const y = size ? clamp(offset.y, size.height) : 0;

  useImperativeHandle(ref, () => ({
    crop: async () => {
      const image = imageRef.current;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = OUTPUT;
      canvas.height = OUTPUT;
      const side = VIEW / scale;
      const left = image.naturalWidth / 2 - side / 2 - x / scale;
      const top = image.naturalHeight / 2 - side / 2 - y / scale;
      canvas.getContext('2d').drawImage(image, left, top, side, side, 0, 0, OUTPUT, OUTPUT);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      return new File([blob], 'avatar.png', { type: 'image/png' });
    },
  }), [scale, x, y]);

  return (
    <Box data-testid="avatar-cropper" sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
      <Box
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX - x, y: e.clientY - y };
        }}
        onPointerMove={(e) => drag.current && setOffset({ x: e.clientX - drag.current.x, y: e.clientY - drag.current.y })}
        onPointerUp={() => { drag.current = null; }}
        sx={{ width: VIEW, height: VIEW, position: 'relative', overflow: 'hidden', borderRadius: '50%', bgcolor: 'action.hover', cursor: 'grab', touchAction: 'none' }}
      >
        {url && (
          <img
            ref={imageRef}
            src={url}
            alt="Your new avatar"
            draggable={false}
            onLoad={(e) => setSize({ width: e.target.naturalWidth, height: e.target.naturalHeight })}
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              maxWidth: 'none',
              width: size ? size.width * scale : VIEW,
              transform: `translate(-50%, -50%) translate(${x}px, ${y}px)`,
              userSelect: 'none',
            }}
          />
        )}
      </Box>
      <Slider size="small" aria-label="Zoom" min={1} max={3} step={0.01} value={zoom} onChange={(e, value) => setZoom(value)} sx={{ width: VIEW }} />
      <Typography variant="caption" color="text.secondary">Drag to reposition</Typography>
    </Box>
  );
});

export default AvatarCropper;
