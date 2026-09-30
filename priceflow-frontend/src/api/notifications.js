import client from "./client";

export const getNotifications = (params = {}) => {
  return client.get("/notifications", { params });
};

export const getUnreadCount = () => {
  return client.get("/notifications/unread-count");
};

export const markNotificationRead = (notificationId) => {
  return client.patch(`/notifications/${notificationId}/read`);
};

export const markAllNotificationsRead = () => {
  return client.post("/notifications/read-all");
};
