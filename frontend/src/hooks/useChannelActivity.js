import { useCallback, useEffect, useRef, useState } from 'react';
import * as api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useNotifier } from '../contexts/NotificationContext';

const MARK_READ_DELAY_MS = 250; // groups bursts of messages into one update
const NOTIFY_DELAY_MS = 1000; // gives another tab time to report the message as read

const isTabVisible = () => document.visibilityState === 'visible';

const describe = ({ isDirect, senderName, channelName }) =>
  isDirect ? senderName : `${senderName} in #${channelName}`;

const showDesktopNotification = (activity, userId, onClick) => {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const notification = new Notification(describe(activity), {
      body: activity.preview,
      tag: `${userId}-${activity.messageId}`, // several hidden tabs still show just one
    });
    notification.onclick = () => {
      window.focus();
      onClick();
      notification.close();
    };
  } catch (err) {
    console.warn('Desktop notification failed:', err.message); // e.g. unsupported on Android
  }
};

// Unread counts and notifications for every channel the user belongs to.
// A channel counts as read while it is open in a visible tab.
export function useChannelActivity({ socket, isConnected, selectedChannelId, openChannel }) {
  const showToast = useNotifier();
  const userId = useAuth().user?.id;
  const [unreadCounts, setUnreadCounts] = useState({}); // channelId -> count

  // Current values for the long-lived listeners below
  const latest = useRef({});
  latest.current = { selectedChannelId, openChannel, showToast, unreadCounts };

  const clearUnread = useCallback((channelId) => {
    setUnreadCounts((counts) => (counts[channelId] ? { ...counts, [channelId]: 0 } : counts));
  }, []);

  // Mark the open channel as read when it's opened, after reconnecting, and on returning to the tab
  useEffect(() => {
    if (!socket || !isConnected || !selectedChannelId) return undefined;
    const markRead = () => {
      if (!isTabVisible()) return;
      clearUnread(selectedChannelId);
      socket.emit('markRead', selectedChannelId);
    };
    markRead();
    document.addEventListener('visibilitychange', markRead);
    return () => document.removeEventListener('visibilitychange', markRead);
  }, [socket, isConnected, selectedChannelId, clearUnread]);

  // Load counts on connect, and again after reconnecting to pick up whatever we missed
  useEffect(() => {
    if (!isConnected) return undefined;
    let cancelled = false;
    api
      .fetchUnreadCounts()
      .then((counts) => {
        if (cancelled) return;
        const openChannelId = latest.current.selectedChannelId;
        setUnreadCounts(isTabVisible() ? { ...counts, [openChannelId]: 0 } : counts);
      })
      .catch((err) => console.error('Failed to load unread counts:', err.message));
    return () => {
      cancelled = true;
    };
  }, [isConnected]);

  useEffect(() => {
    if (!socket) return undefined;
    const notifyTimers = new Set();
    let markReadTimer;

    // Visible tabs announce the messages they handle, so hidden tabs
    // of the same account don't notify as well
    const tabs = 'BroadcastChannel' in window ? new BroadcastChannel(`peersync-activity-${userId}`) : null;
    const handledElsewhere = new Set();
    if (tabs) tabs.onmessage = ({ data }) => handledElsewhere.add(data);

    const notify = (activity) => {
      const handled = handledElsewhere.delete(activity.messageId);
      if (!latest.current.unreadCounts[activity.channelId]) return; // read in the meantime

      // In-app banner for every new message. Off for now: uncomment to bring it back for demos.
      // if (isTabVisible()) {
      //   latest.current.showToast(`${describe(activity)}: ${activity.preview}`, 'info');
      // }

      // Desktop notifications are for messages aimed at you; others just raise the unread count
      const isForMe = activity.isDirect || activity.mentionedUserIds.includes(userId);
      if (!isTabVisible() && !handled && isForMe) {
        showDesktopNotification(activity, userId, () =>
          latest.current.openChannel(activity.workspaceId, activity.channelId)
        );
      }
    };

    const onActivity = (activity) => {
      const { channelId, messageId } = activity;
      if (isTabVisible()) {
        tabs?.postMessage(messageId);
        if (channelId === latest.current.selectedChannelId) {
          clearTimeout(markReadTimer);
          markReadTimer = setTimeout(() => socket.emit('markRead', channelId), MARK_READ_DELAY_MS);
          return;
        }
      }
      setUnreadCounts((counts) => ({ ...counts, [channelId]: (counts[channelId] || 0) + 1 }));
      const timer = setTimeout(() => {
        notifyTimers.delete(timer);
        notify(activity);
      }, NOTIFY_DELAY_MS);
      notifyTimers.add(timer);
    };
    const onRead = ({ channelId }) => clearUnread(channelId);

    socket.on('channelActivity', onActivity);
    socket.on('channelRead', onRead);
    return () => {
      socket.off('channelActivity', onActivity);
      socket.off('channelRead', onRead);
      notifyTimers.forEach(clearTimeout);
      clearTimeout(markReadTimer);
      tabs?.close();
      setUnreadCounts({});
    };
  }, [socket, userId, clearUnread]);

  return unreadCounts;
}
