import {
  getInAppNotifications,
  markNotificationAsRead,
} from "../api";

const mapNotificationLink = (notification) => {
  const deviceId = notification.deviceId || notification.device?.deviceId;
  const pondId = notification.pondId || notification.pond?.id;

  return `/user/usermonitoring?deviceId=${deviceId || ""}&pondId=${pondId || ""}`;
};

export const getUserNotifications = async () => {
  try {
    const data = await getInAppNotifications(20);

    const notifications = data.map((item) => ({
      id: item.id,
      title: item.title || "Thông báo hệ thống",
      message: item.message || item.content || "",
      level: String(item.level || item.type || "info").toLowerCase(),
      time: item.createdAt || item.time || "Vừa xong",
      read: Boolean(item.read),
      link: mapNotificationLink(item),
      raw: item,
    }));

    return {
      notifications,
      currentDangerPondIds: [],
    };
  } catch (error) {
    console.error("Lỗi lấy thông báo:", error);
    return {
      notifications: [],
      currentDangerPondIds: [],
    };
  }
};

export const markUserNotificationsAsSeen = async ({ notificationId } = {}) => {
  if (!notificationId) return;

  try {
    await markNotificationAsRead(notificationId);
  } catch (error) {
    console.error("Lỗi đánh dấu đã đọc:", error);
  }
};