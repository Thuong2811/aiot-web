import {
  getPendingUsers,
  getBackendDevices,
  getSensorData,
  getAIResult
} from "../api";

const SEEN_PENDING_USERS_KEY = "admin_seen_pending_user_ids";
const SEEN_DANGER_PONDS_KEY = "admin_seen_danger_pond_ids";

const readStorage = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key) || "[]");
  } catch {
    return [];
  }
};

const getPondName = (device, index) => {
  return (
    device?.pondName ||
    device?.pond?.name ||
    device?.pond?.pondName ||
    device?.name ||
    `Ao ${index + 1}`
  );
};

export const getAdminNotifications = async () => {
  const notifications = [];

  const seenPendingUserIds = readStorage(SEEN_PENDING_USERS_KEY);
  const seenDangerPondIds = readStorage(SEEN_DANGER_PONDS_KEY);

  let currentPendingUserIds = [];
  let currentDangerPondIds = [];

  try {
    const pendingUsers = await getPendingUsers();

    currentPendingUserIds = pendingUsers.map((user) => user.id);

    const newUsers = pendingUsers.filter(
      (user) => !seenPendingUserIds.includes(user.id)
    );

    if (newUsers.length > 0) {
      notifications.push({
        id: "new-pending-users",
        title: "Tài khoản đăng ký mới",
        message: `Có ${newUsers.length} tài khoản mới đang chờ duyệt.`,
        level: "warning",
        time: "Vừa xong",
        read: false
      });
    }
  } catch {}

  try {
    const devices = await getBackendDevices();

    for (let index = 0; index < devices.length; index += 1) {
      const device = devices[index];
      const deviceId = device.deviceId || device.id;
      const pondName = getPondName(device, index);

      if (!deviceId) continue;

      const sensor = await getSensorData(deviceId);
      const ai = await getAIResult(sensor);

      if (ai?.type === "danger") {
        currentDangerPondIds.push(deviceId);

        if (!seenDangerPondIds.includes(deviceId)) {
          notifications.push({
            id: `danger-pond-${deviceId}`,
            title: `Cảnh báo nặng: ${pondName}`,
            message: `${ai.alert}. ${ai.action}`,
            level: "danger",
            time: "Vừa xong",
            read: false
          });
        }
      }
    }
  } catch {}

  return {
    notifications,
    currentPendingUserIds,
    currentDangerPondIds
  };
};

export const markAdminNotificationsAsSeen = ({
  pendingUserIds = [],
  dangerPondIds = []
}) => {
  localStorage.setItem(
    SEEN_PENDING_USERS_KEY,
    JSON.stringify(pendingUserIds)
  );

  localStorage.setItem(
    SEEN_DANGER_PONDS_KEY,
    JSON.stringify(dangerPondIds)
  );
};