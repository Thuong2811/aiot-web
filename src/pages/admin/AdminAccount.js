import { useEffect, useState } from "react";
import {
  getUsers,
  getPendingUsers,
  approveUser,
  rejectUser,
  lockUser,
  unlockUser,
  updateUserRole,
  updateProfile,
  getPonds,
} from "../../api";

export default function AdminAccount() {
  const savedUser =
    JSON.parse(localStorage.getItem("userInfo") || "null") ||
    JSON.parse(localStorage.getItem("user") || "null") ||
    {};

  const [activeTab, setActiveTab] = useState("profile");
  const [users, setUsers] = useState([]);
  const [ponds, setPonds] = useState([]);
  const [approveConfig, setApproveConfig] = useState({});
  const [loading, setLoading] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const [adminInfo, setAdminInfo] = useState({
    name: savedUser.name || savedUser.fullName || "Admin",
    username: savedUser.username || "admin",
    email: savedUser.email || "admin@gmail.com",
    phone: savedUser.phone || "Chưa cập nhật",
    role: savedUser.role || "ADMIN",
    status: savedUser.status || savedUser.approvalStatus || "APPROVED",
  });

  const [form, setForm] = useState({
    name: adminInfo.name,
    email: adminInfo.email,
    phone: adminInfo.phone,
  });

  useEffect(() => {
    if (activeTab === "users") {
      loadUsers();
      loadPonds();
    }
  }, [activeTab]);

  const loadUsers = async () => {
    try {
      setLoading(true);

      const allUsers = await getUsers().catch(() => []);
      const pendingUsers = await getPendingUsers().catch(() => []);

      const safeAll = Array.isArray(allUsers) ? allUsers : [];
      const safePending = Array.isArray(pendingUsers) ? pendingUsers : [];

      const mergedUsers = [
        ...safePending,
        ...safeAll.filter(
          (user) => !safePending.some((pending) => String(pending.id) === String(user.id))
        ),
      ];

      setUsers(mergedUsers);
    } catch (err) {
      alert(err.message || "Không tải được danh sách người dùng");
    } finally {
      setLoading(false);
    }
  };

  const loadPonds = async () => {
    try {
      const data = await getPonds().catch(() => []);
      setPonds(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Không tải được danh sách ao:", err);
      setPonds([]);
    }
  };

  const handleSaveProfile = async () => {
    if (!form.name || !form.email || !form.phone) {
      alert("Vui lòng nhập đầy đủ thông tin");
      return;
    }

    try {
      setSavingProfile(true);

      const updatedFromBackend = await updateProfile({
        fullName: form.name,
        email: form.email,
        phone: form.phone,
      });

      const updatedUser = {
        ...savedUser,
        ...updatedFromBackend,
        name: updatedFromBackend?.fullName || form.name,
        fullName: updatedFromBackend?.fullName || form.name,
        email: updatedFromBackend?.email || form.email,
        phone: updatedFromBackend?.phone || form.phone,
      };

      localStorage.setItem("userInfo", JSON.stringify(updatedUser));
      localStorage.setItem("user", JSON.stringify(updatedUser));

      setAdminInfo({
        ...adminInfo,
        name: updatedUser.fullName || updatedUser.name,
        email: updatedUser.email,
        phone: updatedUser.phone,
      });

      setForm({
        name: updatedUser.fullName || updatedUser.name,
        email: updatedUser.email,
        phone: updatedUser.phone,
      });

      setIsEditing(false);
      alert("Cập nhật thông tin thành công");
    } catch (err) {
      alert(err.message || "Cập nhật thông tin thất bại");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleApprove = async (user) => {
    const config = approveConfig[user.id] || {};

    if (!config.pondId) {
      alert("Vui lòng chọn ao trước khi duyệt tài khoản.");
      return;
    }

    const role = String(config.role || user.role || "USER").toUpperCase();

    const approveData = {
      role,
      pondIds: [Number(config.pondId)],
      deviceIds: [],
      accessType: role === "TECHNICIAN" ? "READ_WRITE" : "OWNER",
    };

    if (!window.confirm("Bạn có chắc muốn duyệt tài khoản này?")) return;

    try {
      await approveUser(user.id, approveData);
      alert("Đã duyệt tài khoản");
      await loadUsers();
    } catch (err) {
      alert(err.message || "Duyệt tài khoản thất bại");
    }
  };

  const handleReject = async (id) => {
    if (!window.confirm("Bạn có chắc muốn từ chối tài khoản này?")) return;

    try {
      await rejectUser(id);
      alert("Đã từ chối tài khoản");
      await loadUsers();
    } catch (err) {
      alert(err.message || "Từ chối tài khoản thất bại");
    }
  };

  const handleLock = async (user) => {
    const id = user?.id || user;

    if (!id) {
      alert("Không tìm thấy ID người dùng để khóa");
      return;
    }

    if (!window.confirm("Bạn có chắc muốn khóa tài khoản này?")) return;

    try {
      await lockUser(id, "Admin khóa tài khoản người dùng");
      alert("Đã khóa tài khoản");
      await loadUsers();
    } catch (err) {
      alert(err.message || "Khóa tài khoản thất bại");
    }
  };

  const handleUnlock = async (user) => {
    const id = user?.id || user;

    if (!id) {
      alert("Không tìm thấy ID người dùng để mở khóa");
      return;
    }

    if (!window.confirm("Bạn có chắc muốn mở khóa tài khoản này?")) return;

    try {
      await unlockUser(id, "Admin mở lại tài khoản người dùng");
      alert("Đã mở khóa tài khoản");
      await loadUsers();
    } catch (err) {
      alert(err.message || "Mở khóa tài khoản thất bại");
    }
  };

  const handleChangeRole = async (id, role) => {
    try {
      await updateUserRole(id, role);

      setUsers((prev) =>
        prev.map((user) =>
          String(user.id) === String(id) ? { ...user, role } : user
        )
      );

      alert("Đã cập nhật vai trò");
    } catch (err) {
      alert(err.message || "Cập nhật vai trò thất bại");
    }
  };

const normalizeStatus = (status, active, approvalStatus) => {
  const statusValue = String(status || "").toUpperCase();
  const approvalValue = String(approvalStatus || "").toUpperCase();

  if (statusValue === "PENDING" || approvalValue === "PENDING") {
    return "pending";
  }

  if (statusValue === "REJECTED" || approvalValue === "REJECTED") {
    return "rejected";
  }

  if (
    statusValue === "LOCKED" ||
    statusValue === "INACTIVE" ||
    statusValue === "DEACTIVATED" ||
    statusValue === "DISABLED" ||
    statusValue === "BLOCKED" ||
    (active === false && approvalValue === "APPROVED")
  ) {
    return "locked";
  }

  if (
    active === true ||
    statusValue === "APPROVED" ||
    statusValue === "ACTIVE" ||
    approvalValue === "APPROVED"
  ) {
    return "active";
  }

  return "pending";
};

  const getRoleText = (role) => {
    const value = String(role || "").toUpperCase();

    if (value === "ADMIN") return "Quản trị viên";
    if (value === "TECHNICIAN") return "Kỹ thuật viên";
    if (value === "USER") return "Người dùng";

    return role || "Không xác định";
  };

  const getStatusText = (status, active, approvalStatus) => {
    const value = normalizeStatus(status, active, approvalStatus);

    if (value === "active") return "Đang hoạt động";
    if (value === "pending") return "Chờ duyệt";
    if (value === "locked") return "Đã khóa";
    if (value === "rejected") return "Đã từ chối";

    return "Chờ duyệt";
  };

  const getStatusStyle = (status, active, approvalStatus) => {
    const value = normalizeStatus(status, active, approvalStatus);

    if (value === "active") {
      return { ...styles.badge, background: "#dcfce7", color: "#15803d" };
    }

    if (value === "pending") {
      return { ...styles.badge, background: "#fef3c7", color: "#b45309" };
    }

    if (value === "locked" || value === "rejected") {
      return { ...styles.badge, background: "#fee2e2", color: "#b91c1c" };
    }

    return { ...styles.badge, background: "#e2e8f0", color: "#475569" };
  };

  const getPondId = (pond) => pond.id || pond.pondId;
  const getPondName = (pond) =>
    pond.name || pond.pondName || `Ao ${pond.id || pond.pondId}`;

  return (
    <div>
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>👤 Tài khoản & người dùng</h1>
          <p style={styles.subtitle}>
            Quản lý hồ sơ Admin, duyệt tài khoản, phân quyền và cấp ao truy cập.
          </p>
        </div>
      </div>

      <div style={styles.tabs}>
        <button
          style={activeTab === "profile" ? styles.activeTab : styles.tab}
          onClick={() => setActiveTab("profile")}
        >
          Hồ sơ Admin
        </button>

        <button
          style={activeTab === "users" ? styles.activeTab : styles.tab}
          onClick={() => setActiveTab("users")}
        >
          Quản lý người dùng
        </button>
      </div>

      {activeTab === "profile" && (
        <div style={styles.wrapper}>
          <div style={styles.card}>
            <div style={styles.avatar}>
              {(adminInfo.name || "A").charAt(0).toUpperCase()}
            </div>

            <h2 style={styles.name}>{adminInfo.name}</h2>
            <p style={styles.email}>{adminInfo.email}</p>

            <div style={styles.badgeRow}>
              <span style={styles.roleBadge}>{getRoleText(adminInfo.role)}</span>
              <span style={styles.statusBadge}>
                {getStatusText(adminInfo.status, true, adminInfo.status)}
              </span>
            </div>

            <div style={styles.infoBox}>
              <div style={styles.infoItem}>
                <span>Tên đăng nhập</span>
                <strong>{adminInfo.username}</strong>
              </div>

              <div style={styles.infoItem}>
                <span>Số điện thoại</span>
                <strong>{adminInfo.phone}</strong>
              </div>

              <div style={styles.infoItem}>
                <span>Vai trò</span>
                <strong>{getRoleText(adminInfo.role)}</strong>
              </div>
            </div>
          </div>

          <div style={styles.formCard}>
            <div style={styles.formHeader}>
              <h2 style={styles.formTitle}>Thông tin cá nhân</h2>

              <button
                style={isEditing ? styles.cancelButton : styles.editButton}
                onClick={() => {
                  if (isEditing) {
                    setForm({
                      name: adminInfo.name,
                      email: adminInfo.email,
                      phone: adminInfo.phone,
                    });
                  }

                  setIsEditing(!isEditing);
                }}
              >
                {isEditing ? "Hủy" : "Chỉnh sửa"}
              </button>
            </div>

            {!isEditing ? (
              <div style={styles.viewContent}>
                <p>
                  <strong>Họ tên:</strong> {adminInfo.name}
                </p>
                <p>
                  <strong>Email:</strong> {adminInfo.email}
                </p>
                <p>
                  <strong>Số điện thoại:</strong> {adminInfo.phone}
                </p>
                <p>
                  <strong>Quyền hạn:</strong> Admin có quyền quản lý người dùng,
                  duyệt tài khoản, quản lý ao, thiết bị và cấu hình hệ thống.
                </p>
              </div>
            ) : (
              <div>
                <label style={styles.label}>Họ và tên</label>
                <input
                  style={styles.input}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />

                <label style={styles.label}>Email</label>
                <input
                  style={styles.input}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />

                <label style={styles.label}>Số điện thoại</label>
                <input
                  style={styles.input}
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />

                <button
                  style={{
                    ...styles.saveButton,
                    opacity: savingProfile ? 0.7 : 1,
                    cursor: savingProfile ? "not-allowed" : "pointer",
                  }}
                  onClick={handleSaveProfile}
                  disabled={savingProfile}
                >
                  {savingProfile ? "Đang lưu..." : "Lưu thay đổi"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === "users" && (
        <div style={styles.userCard}>
          <div style={styles.tableHeader}>
            <div>
              <h2 style={styles.formTitle}>Danh sách người dùng</h2>
              <p style={styles.subtitle}>
                Duyệt tài khoản mới, chọn ao truy cập, khóa tài khoản và phân quyền.
              </p>
            </div>

            <button style={styles.refreshButton} onClick={loadUsers}>
              {loading ? "Đang tải..." : "Tải lại"}
            </button>
          </div>

          {loading ? (
            <p>Đang tải dữ liệu...</p>
          ) : (
            <div style={styles.tableWrap}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Người dùng</th>
                    <th style={styles.th}>Email</th>
                    <th style={styles.th}>Số điện thoại</th>
                    <th style={styles.th}>Vai trò</th>
                    <th style={styles.th}>Trạng thái</th>
                    <th style={styles.th}>Hành động</th>
                  </tr>
                </thead>

                <tbody>
                  {users.length === 0 ? (
                    <tr>
                      <td style={styles.emptyCell} colSpan="6">
                        Chưa có tài khoản nào
                      </td>
                    </tr>
                  ) : (
                    users.map((user) => {
                      const status = normalizeStatus(
                        user.status,
                        user.active,
                        user.approvalStatus
                      );

                      return (
                        <tr key={user.id}>
                          <td style={styles.td}>
                            <strong>{user.name || user.fullName || "Chưa có tên"}</strong>
                            <br />
                            <span style={styles.smallText}>
                              @{user.username || "unknown"}
                            </span>
                          </td>

                          <td style={styles.td}>
                            {user.email || "Chưa có email"}
                          </td>

                          <td style={styles.td}>
                            {user.phone || "Chưa cập nhật"}
                          </td>

                          <td style={styles.td}>
                            {status === "pending" ? (
                              <select
                                style={styles.select}
                                value={
                                  approveConfig[user.id]?.role ||
                                  String(user.role || "USER").toUpperCase()
                                }
                                onChange={(e) =>
                                  setApproveConfig((prev) => ({
                                    ...prev,
                                    [user.id]: {
                                      ...prev[user.id],
                                      role: e.target.value,
                                    },
                                  }))
                                }
                              >
                                <option value="USER">Người dùng</option>
                                <option value="TECHNICIAN">Kỹ thuật viên</option>
                                <option value="ADMIN">Admin</option>
                              </select>
                            ) : (
                              <select
                                style={styles.select}
                                value={String(user.role || "USER").toUpperCase()}
                                onChange={(e) =>
                                  handleChangeRole(user.id, e.target.value)
                                }
                              >
                                <option value="USER">Người dùng</option>
                                <option value="TECHNICIAN">Kỹ thuật viên</option>
                                <option value="ADMIN">Admin</option>
                              </select>
                            )}
                          </td>

                          <td style={styles.td}>
                            <span
                              style={getStatusStyle(
                                user.status,
                                user.active,
                                user.approvalStatus
                              )}
                            >
                              {getStatusText(
                                user.status,
                                user.active,
                                user.approvalStatus
                              )}
                            </span>
                          </td>

                          <td style={styles.td}>
                            <div style={styles.actionGroup}>
                              {status === "pending" && (
                                <>
                                  <select
                                    style={styles.select}
                                    value={approveConfig[user.id]?.pondId || ""}
                                    onChange={(e) =>
                                      setApproveConfig((prev) => ({
                                        ...prev,
                                        [user.id]: {
                                          ...prev[user.id],
                                          pondId: e.target.value,
                                        },
                                      }))
                                    }
                                  >
                                    <option value="">Chọn ao</option>
                                    {ponds.map((pond) => (
                                      <option key={getPondId(pond)} value={getPondId(pond)}>
                                        {getPondName(pond)}
                                      </option>
                                    ))}
                                  </select>

                                  <button
                                    style={styles.approveButton}
                                    onClick={() => handleApprove(user)}
                                  >
                                    Duyệt
                                  </button>

                                  <button
                                    style={styles.rejectButton}
                                    onClick={() => handleReject(user.id)}
                                  >
                                    Từ chối
                                  </button>
                                </>
                              )}

                              {status === "active" && (
                                <button
                                  style={styles.lockButton}
                                  onClick={() => handleLock(user)}
                                >
                                  Khóa
                                </button>
                              )}

                              {status === "locked" && (
                                <button
                                  style={styles.unlockButton}
                                  onClick={() => handleUnlock(user)}
                                >
                                  Mở khóa
                                </button>
                              )}

                              {status === "rejected" && (
                                <span style={styles.smallText}>Đã từ chối</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const styles = {
  header: {
    marginBottom: "20px",
  },

  title: {
    margin: 0,
    color: "#0f172a",
  },

  subtitle: {
    marginTop: "6px",
    color: "#64748b",
  },

  tabs: {
    display: "flex",
    gap: "10px",
    marginBottom: "24px",
    flexWrap: "wrap",
  },

  tab: {
    padding: "11px 18px",
    border: "1px solid #cbd5e1",
    background: "white",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: "700",
    color: "#334155",
  },

  activeTab: {
    padding: "11px 18px",
    border: "1px solid #2563eb",
    background: "#2563eb",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: "700",
    color: "white",
  },

  wrapper: {
    display: "grid",
    gridTemplateColumns: "360px 1fr",
    gap: "24px",
  },

  card: {
    background: "white",
    padding: "30px",
    borderRadius: "18px",
    boxShadow: "0 8px 24px rgba(15,23,42,0.08)",
  },

  avatar: {
    width: "90px",
    height: "90px",
    borderRadius: "50%",
    background: "linear-gradient(135deg,#3b82f6,#06b6d4)",
    color: "white",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "36px",
    fontWeight: "700",
    marginBottom: "16px",
  },

  name: {
    margin: "0 0 6px",
    color: "#0f172a",
  },

  email: {
    color: "#64748b",
    marginBottom: "16px",
  },

  badgeRow: {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
    marginBottom: "20px",
  },

  roleBadge: {
    padding: "7px 12px",
    borderRadius: "999px",
    background: "#dbeafe",
    color: "#1d4ed8",
    fontWeight: "700",
    fontSize: "13px",
  },

  statusBadge: {
    padding: "7px 12px",
    borderRadius: "999px",
    background: "#dcfce7",
    color: "#15803d",
    fontWeight: "700",
    fontSize: "13px",
  },

  infoBox: {
    marginTop: "20px",
    display: "grid",
    gap: "14px",
  },

  infoItem: {
    padding: "14px",
    borderRadius: "12px",
    background: "#f8fafc",
    display: "flex",
    justifyContent: "space-between",
    gap: "12px",
  },

  formCard: {
    background: "white",
    padding: "30px",
    borderRadius: "18px",
    boxShadow: "0 8px 24px rgba(15,23,42,0.08)",
  },

  formHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "12px",
    marginBottom: "20px",
  },

  formTitle: {
    margin: 0,
    color: "#0f172a",
  },

  viewContent: {
    lineHeight: "1.9",
    color: "#334155",
  },

  label: {
    color: "#64748b",
    fontSize: "14px",
    display: "block",
    marginBottom: "8px",
  },

  input: {
    width: "100%",
    padding: "12px 14px",
    marginBottom: "14px",
    borderRadius: "10px",
    border: "1px solid #cbd5e1",
    outline: "none",
    boxSizing: "border-box",
  },

  editButton: {
    padding: "10px 16px",
    border: "none",
    borderRadius: "10px",
    background: "#2563eb",
    color: "white",
    fontWeight: "700",
    cursor: "pointer",
  },

  cancelButton: {
    padding: "10px 16px",
    border: "none",
    borderRadius: "10px",
    background: "#ef4444",
    color: "white",
    fontWeight: "700",
    cursor: "pointer",
  },

  saveButton: {
    width: "100%",
    padding: "13px",
    border: "none",
    borderRadius: "10px",
    background: "#06b6d4",
    color: "white",
    fontWeight: "700",
    marginTop: "8px",
  },

  userCard: {
    background: "white",
    padding: "30px",
    borderRadius: "18px",
    boxShadow: "0 8px 24px rgba(15,23,42,0.08)",
  },

  tableHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "20px",
    gap: "12px",
    flexWrap: "wrap",
  },

  refreshButton: {
    padding: "10px 16px",
    border: "none",
    borderRadius: "10px",
    background: "#0f172a",
    color: "white",
    fontWeight: "700",
    cursor: "pointer",
  },

  tableWrap: {
    overflowX: "auto",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
  },

  th: {
    textAlign: "left",
    padding: "14px",
    background: "#f1f5f9",
    color: "#334155",
    fontSize: "14px",
    borderBottom: "1px solid #e2e8f0",
    whiteSpace: "nowrap",
  },

  td: {
    padding: "14px",
    borderBottom: "1px solid #e2e8f0",
    color: "#334155",
    verticalAlign: "middle",
  },

  emptyCell: {
    padding: "28px",
    textAlign: "center",
    color: "#64748b",
  },

  smallText: {
    color: "#64748b",
    fontSize: "13px",
  },

  select: {
    padding: "9px 10px",
    borderRadius: "8px",
    border: "1px solid #cbd5e1",
    outline: "none",
    background: "white",
    maxWidth: "170px",
  },

  badge: {
    padding: "7px 12px",
    borderRadius: "999px",
    fontWeight: "700",
    fontSize: "13px",
    display: "inline-block",
    whiteSpace: "nowrap",
  },

  actionGroup: {
    display: "flex",
    gap: "8px",
    flexWrap: "wrap",
    alignItems: "center",
  },

  approveButton: {
    padding: "8px 11px",
    border: "none",
    borderRadius: "8px",
    background: "#16a34a",
    color: "white",
    fontWeight: "700",
    cursor: "pointer",
  },

  rejectButton: {
    padding: "8px 11px",
    border: "none",
    borderRadius: "8px",
    background: "#ef4444",
    color: "white",
    fontWeight: "700",
    cursor: "pointer",
  },

  lockButton: {
    padding: "8px 11px",
    border: "none",
    borderRadius: "8px",
    background: "#f97316",
    color: "white",
    fontWeight: "700",
    cursor: "pointer",
  },

  unlockButton: {
    padding: "8px 11px",
    border: "none",
    borderRadius: "8px",
    background: "#0284c7",
    color: "white",
    fontWeight: "700",
    cursor: "pointer",
  },
};