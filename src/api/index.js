// ===== MEMORY =====
let history = [];

let devices = [
  { id: 1, name: "ESP32-01", user: "User A", status: "online" },
  { id: 2, name: "ESP32-02", user: "User B", status: "offline" },
  { id: 3, name: "ESP32-03", user: "User C", status: "online" },
  { id: 4, name: "ESP32-04", user: "User D", status: "online" }
];


// ===== AUTH (LOGIN GIẢ LẬP) =====
export const loginAPI = async (username, password) => {
  if (username === "admin" && password === "123") {
    return {
      token: "fake-admin-token",
      role: "admin",
      user: {
        name: "Admin",
        email: "admin@gmail.com"
      }
    };
  }

  if (username === "user" && password === "123") {
    return {
      token: "fake-user-token",
      role: "user",
      user: {
        name: "User",
        email: "user@gmail.com"
      }
    };
  }

  throw new Error("Sai tai khoan hoac mat khau");
};


// ===== SENSOR =====
export const getSensorData = async () => {
  return {
    temperature: 30 + Math.random() * 5,
    ph: 6 + Math.random() * 3,
    salinity: 20 + Math.random() * 10,
    time: new Date().toLocaleTimeString()
  };
};


// ===== AI CORE =====
export const getAIResult = async (data) => {
  if (data.temperature > 32) {
    return {
      type: "danger",
      alert: "Nhiet do cao",
      action: "Bat quat"
    };
  }

  if (data.ph < 6.5 || data.ph > 8.5) {
    return {
      type: "warning",
      alert: "pH bat thuong",
      action: "Dieu chinh nuoc"
    };
  }

  if (data.salinity > 30) {
    return {
      type: "danger",
      alert: "Do man cao",
      action: "Bat bom nuoc"
    };
  }

  return {
    type: "normal",
    alert: "On dinh",
    action: "Khong can xu ly"
  };
};


// ===== AI LOG =====
export const getAILogs = async () => {
  const sensor = await getSensorData();
  const ai = await getAIResult(sensor);

  const users = ["User A", "User B", "User C"];

  const log = {
    ...sensor,
    ...ai,
    user: users[Math.floor(Math.random() * users.length)],
    device: devices[Math.floor(Math.random() * devices.length)].name
  };

  history.unshift(log);
  history = history.slice(0, 12);

  return [...history]; // 🔥 trả về array luôn
};


// ===== DEVICES =====
export const getDevices = async () => {
  const index = Math.floor(Math.random() * devices.length);
  devices[index].status =
    devices[index].status === "online" ? "offline" : "online";

  return [...devices];
};

export const restartDevice = async (id) => {
  devices = devices.map(d =>
    d.id === id ? { ...d, status: "offline" } : d
  );

  setTimeout(() => {
    devices = devices.map(d =>
      d.id === id ? { ...d, status: "online" } : d
    );
  }, 2000);

  return true;
};


// ===== USERS =====
export const getUsers = async () => {
  return [
    {
      id: 1,
      name: "Nguyen Van A",
      email: "a@gmail.com",
      status: "active",
      devices: 2
    },
    {
      id: 2,
      name: "Tran Thi B",
      email: "b@gmail.com",
      status: "inactive",
      devices: 1
    },
    {
      id: 3,
      name: "Le Van C",
      email: "c@gmail.com",
      status: "active",
      devices: 3
    }
  ];
};


// ===== SETTINGS =====
export const getSettings = async () => {
  const data = localStorage.getItem("settings");

  if (data) return JSON.parse(data);

  return {
    tempWarning: 28,
    tempDanger: 32,
    phMin: 6.5,
    phMax: 8.5,
    salinityWarning: 20,
    salinityDanger: 30
  };
};

export const saveSettings = async (settings) => {
  localStorage.setItem("settings", JSON.stringify(settings));
  return true;
};