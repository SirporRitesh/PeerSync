// components/messages/MessageActionsContext.js — what a message row needs from the conversation
// around it (permissions, members, pin and star state), provided once by ChatWindow.
import { createContext, useContext } from 'react';

const MessageActionsContext = createContext(null);
export const MessageActionsProvider = MessageActionsContext.Provider;

export const useMessageActions = () => {
  const context = useContext(MessageActionsContext);
  if (!context) throw new Error('useMessageActions must be used within ChatWindow');
  return context;
};
