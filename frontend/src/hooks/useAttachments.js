// hooks/useAttachments.js — files waiting to be sent with a message
import { useCallback, useEffect, useState } from 'react';
import { ALLOWED_TYPES, extensionOf, MAX_FILE_BYTES, MAX_FILES } from '../utils/files';

// `conversationKey` empties the list when you move to another channel or thread
export const useAttachments = (conversationKey) => {
  const [files, setFiles] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    setFiles([]);
    setError(null);
  }, [conversationKey]);

  const add = useCallback(
    (incoming) => {
      const accepted = [];
      let problem = null;
      Array.from(incoming).forEach((file) => {
        if (!ALLOWED_TYPES.includes(extensionOf(file.name))) {
          problem = `"${file.name}" is not a supported file. Use ${ALLOWED_TYPES.join(', ')}`;
        } else if (file.size > MAX_FILE_BYTES) {
          problem = `"${file.name}" is too large. Files can be up to 10 MB`;
        } else accepted.push(file);
      });
      if (files.length + accepted.length > MAX_FILES) problem = `You can attach up to ${MAX_FILES} files at once`;
      setError(problem);
      setFiles([...files, ...accepted].slice(0, MAX_FILES));
    },
    [files]
  );

  const remove = useCallback((index) => setFiles((current) => current.filter((_, i) => i !== index)), []);
  const clear = useCallback(() => {
    setFiles([]);
    setError(null);
  }, []);
  // Puts files back after a failed send
  const restore = useCallback((previous) => setFiles((current) => [...previous, ...current].slice(0, MAX_FILES)), []);

  return { files, error, add, remove, clear, restore, dismissError: () => setError(null) };
};
