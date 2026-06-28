import {
  getInAppNotifications,
  markNotificationAsRead,
} from "../api";

const mapNotificationLink = (notification) => {
  const deviceId = notification.deviceId || notification.device?.deviceId;
  const pondId = notification.pondId || notification.pond?.id;

  return `/user/monitoring?deviceId=${deviceId || ""}&pondId=${pondId || ""}`;
};

export const mapUserNotification = (item) => {
  const deviceId = item.deviceId || item.device?.deviceId || "";
  const pondName =
    item.pondName ||
    item.pond?.name ||
    item.pond?.pondName ||
    item.pondId ||
    "";

  const baseMessage = item.message || item.content || "";

  const detailText = [
    deviceId ? `Thiết bị: ${deviceId}` : "",
    pondName ? `Ao: ${pondName}` : "",
  ]
    .filter(Boolean)
    .join(" - ");

  return {
    id: item.id || `${item.alertType}-${item.deviceId}-${Date.now()}`,
    title: item.title || `Cảnh báo: ${item.alertType || "Hệ thống"}`,
    message: detailText ? `${baseMessage} (${detailText})` : baseMessage,
    level: String(item.level || item.type || "info").toLowerCase(),
    time: item.createdAt || item.time || "Vừa xong",
    read: Boolean(item.read),
    link: mapNotificationLink(item),
    raw: item,
  };
};

export const getUserNotifications = async () => {
  try {
    const data = await getInAppNotifications(10);

    const notifications = data.map(mapUserNotification);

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