import { getDevices } from "../../api";

const SEEN_TECH_DEVICE_ALERTS_KEY = "technician_seen_device_alert_ids";

const readStorage = (key) => {
  try {
    const data = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
};

export const getTechnicianNotifications = async () => {
  const notifications = [];
  const seenIds = readStorage(SEEN_TECH_DEVICE_ALERTS_KEY);
  const currentDeviceAlertIds = [];

  try {
    const devices = await getDevices();

    devices.forEach((device, index) => {
      const deviceId =
        device.id ||
        `${device.backendDeviceId || device.deviceId || "device"}-${
          device.relayNo || device.group || index + 1
        }`;

      const realDeviceId =
        device.backendDeviceId || device.deviceId || "";

      const deviceName = device.name || `Thiết bị ${index + 1}`;

      const status = String(device.status || "").toLowerCase();

      const connectionStatus = String(
        device.connectionStatus || ""
      ).toUpperCase();

      const deviceStatus = String(
        device.deviceStatus || ""
      ).toUpperCase();

      const isOffline =
        status === "offline" ||
        connectionStatus === "OFFLINE";

      const isInactive =
        deviceStatus === "INACTIVE" ||
        deviceStatus === "LOCKED";

      if (isOffline || isInactive) {
        currentDeviceAlertIds.push(deviceId);

        if (!seenIds.includes(deviceId)) {
          notifications.push({
            id: `device-alert-${deviceId}`,
            title: isOffline
              ? "Thiết bị mất kết nối"
              : "Thiết bị chưa hoạt động",

            message: `${deviceName} cần được kiểm tra hoặc bảo trì.`,

            level: isOffline ? "danger" : "warning",

            time: "Vừa xong",

            read: false,

            link: "/technician/dashboard",

            deviceId: realDeviceId,

            relayNo: device.relayNo,

            group: device.group,

            raw: device,
          });
        }
      }
    });
  } catch (error) {
    console.error(
      "Lỗi lấy thông báo kỹ thuật:",
      error
    );

    return {
      notifications: [],
      currentDeviceAlertIds: [],
    };
  }

  return {
    notifications,
    currentDeviceAlertIds,
  };
};

export const markTechnicianNotificationsAsSeen = ({
  deviceAlertIds = [],
}) => {
  localStorage.setItem(
    SEEN_TECH_DEVICE_ALERTS_KEY,
    JSON.stringify(deviceAlertIds)
  );
};