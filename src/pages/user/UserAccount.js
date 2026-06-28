import { useState } from "react";
import { updateProfile, changePasswordAPI } from "../../api";

export default function UserAccount() {
  const savedUser =
    JSON.parse(localStorage.getItem("user") || "null") ||
    JSON.parse(localStorage.getItem("userInfo") || "{}");

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);

  const [profile, setProfile] = useState({
    name:
      savedUser.name ||
      savedUser.fullName ||
      savedUser.username ||
      "Người dùng",
    username: savedUser.username || "",
    email: savedUser.email || "user@gmail.com",
    phone: savedUser.phone || "Chưa cập nhật",
    role: "Người dùng",
    status: "Đang hoạt động",
  });

  const [formData, setFormData] = useState({
    name:
      savedUser.name ||
      savedUser.fullName ||
      savedUser.username ||
      "Người dùng",
    email: savedUser.email || "user@gmail.com",
    phone: savedUser.phone || "",
  });

  const [passwordForm, setPasswordForm] = useState({
    oldPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const avatarLetter = (profile.name || "U").charAt(0).toUpperCase();

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;

    setPasswordForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleCancel = () => {
    setFormData({
      name: profile.name,
      email: profile.email,
      phone: profile.phone === "Chưa cập nhật" ? "" : profile.phone,
    });

    setEditing(false);
  };

  const handleSave = async () => {
    if (!formData.name.trim()) {
      alert("Vui lòng nhập họ tên.");
      return;
    }

    if (!formData.email.trim()) {
      alert("Vui lòng nhập email.");
      return;
    }

    try {
      setSaving(true);

      const updatedFromBackend = await updateProfile({
        fullName: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
      });

      const updatedUser = {
        ...savedUser,
        ...updatedFromBackend,
        name:
          updatedFromBackend?.fullName ||
          updatedFromBackend?.name ||
          formData.name.trim(),
        fullName:
          updatedFromBackend?.fullName ||
          updatedFromBackend?.name ||
          formData.name.trim(),
        email: updatedFromBackend?.email || formData.email.trim(),
        phone: updatedFromBackend?.phone || formData.phone.trim(),
      };

      localStorage.setItem("user", JSON.stringify(updatedUser));
      localStorage.setItem("userInfo", JSON.stringify(updatedUser));

      setProfile({
        name: updatedUser.fullName || updatedUser.name,
        username: updatedUser.username || profile.username,
        email: updatedUser.email,
        phone: updatedUser.phone || "Chưa cập nhật",
        role: "Người dùng",
        status: "Đang hoạt động",
      });

      setFormData({
        name: updatedUser.fullName || updatedUser.name,
        email: updatedUser.email,
        phone: updatedUser.phone || "",
      });

      setEditing(false);
      alert("Đã cập nhật thông tin tài khoản!");
    } catch (error) {
      alert(error.message || "Không cập nhật được thông tin tài khoản.");
    } finally {
      setSaving(false);
    }
  };

  const handleCancelPassword = () => {
    setPasswordForm({
      oldPassword: "",
      newPassword: "",
      confirmPassword: "",
    });

    setPasswordOpen(false);
  };

  const handleChangePassword = async () => {
    if (!passwordForm.oldPassword) {
      alert("Vui lòng nhập mật khẩu hiện tại.");
      return;
    }

    if (!passwordForm.newPassword) {
      alert("Vui lòng nhập mật khẩu mới.");
      return;
    }

    if (passwordForm.newPassword.length < 6) {
      alert("Mật khẩu mới phải có ít nhất 6 ký tự.");
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      alert("Mật khẩu xác nhận không khớp.");
      return;
    }

    try {
      setPasswordSaving(true);

      await changePasswordAPI({
        oldPassword: passwordForm.oldPassword,
        newPassword: passwordForm.newPassword,
      });

      alert("Đổi mật khẩu thành công!");

      setPasswordForm({
        oldPassword: "",
        newPassword: "",
        confirmPassword: "",
      });

      setPasswordOpen(false);
    } catch (error) {
      alert(error.message || "Không đổi được mật khẩu.");
    } finally {
      setPasswordSaving(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>👤 Tài khoản người dùng</h1>
          <p style={styles.subtitle}>
            Quản lý thông tin cá nhân và bảo mật tài khoản trong hệ thống AIoT
          </p>
        </div>

        {!editing && !passwordOpen && (
          <button style={styles.editTopButton} onClick={() => setEditing(true)}>
            ✏️ Chỉnh sửa
          </button>
        )}
      </div>

      <div style={styles.container}>
        <div style={styles.profileCard}>
          <div style={styles.cover}></div>

          <div style={styles.avatarWrap}>
            <div style={styles.avatar}>{avatarLetter}</div>
          </div>

          <h2 style={styles.name}>{profile.name}</h2>
          <p style={styles.email}>{profile.email}</p>

          <div style={styles.badgeRow}>
            <span style={styles.roleBadge}>👤 {profile.role}</span>
            <span style={styles.statusBadge}>🟢 {profile.status}</span>
          </div>

          <div style={styles.divider}></div>

          <div style={styles.infoList}>
            <div style={styles.infoItem}>
              <span style={styles.infoLabel}>Họ tên</span>
              <strong style={styles.infoValue}>{profile.name}</strong>
            </div>

            <div style={styles.infoItem}>
              <span style={styles.infoLabel}>Tên đăng nhập</span>
              <strong style={styles.infoValue}>
                {profile.username || "Chưa có"}
              </strong>
            </div>

            <div style={styles.infoItem}>
              <span style={styles.infoLabel}>Email</span>
              <strong style={styles.infoValue}>{profile.email}</strong>
            </div>

            <div style={styles.infoItem}>
              <span style={styles.infoLabel}>Số điện thoại</span>
              <strong style={styles.infoValue}>{profile.phone}</strong>
            </div>

            <div style={styles.infoItem}>
              <span style={styles.infoLabel}>Vai trò</span>
              <strong style={styles.infoValue}>{profile.role}</strong>
            </div>

            <div style={styles.infoItem}>
              <span style={styles.infoLabel}>Trạng thái</span>
              <strong style={{ ...styles.infoValue, color: "#16a34a" }}>
                {profile.status}
              </strong>
            </div>
          </div>
        </div>

        <div style={styles.rightPanel}>
          {editing ? (
            <div style={styles.panel}>
              <h3 style={styles.panelTitle}>✏️ Chỉnh sửa thông tin</h3>

              <div style={styles.formGroup}>
                <label style={styles.label}>Họ tên</label>
                <input
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  style={styles.input}
                  placeholder="Nhập họ tên"
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Email</label>
                <input
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  style={styles.input}
                  placeholder="Nhập email"
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Số điện thoại</label>
                <input
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  style={styles.input}
                  placeholder="Nhập số điện thoại"
                />
              </div>

              <div style={styles.buttonRow}>
                <button
                  style={{
                    ...styles.saveButton,
                    opacity: saving ? 0.7 : 1,
                    cursor: saving ? "not-allowed" : "pointer",
                  }}
                  onClick={handleSave}
                  disabled={saving}
                >
                  {saving ? "Đang lưu..." : "💾 Lưu thay đổi"}
                </button>

                <button
                  style={styles.cancelButton}
                  onClick={handleCancel}
                  disabled={saving}
                >
                  Hủy
                </button>
              </div>
            </div>
          ) : passwordOpen ? (
            <div style={styles.panel}>
              <h3 style={styles.panelTitle}>🔐 Đổi mật khẩu</h3>

              <div style={styles.formGroup}>
                <label style={styles.label}>Mật khẩu hiện tại</label>
                <input
                  name="oldPassword"
                  type="password"
                  value={passwordForm.oldPassword}
                  onChange={handlePasswordChange}
                  style={styles.input}
                  placeholder="Nhập mật khẩu hiện tại"
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Mật khẩu mới</label>
                <input
                  name="newPassword"
                  type="password"
                  value={passwordForm.newPassword}
                  onChange={handlePasswordChange}
                  style={styles.input}
                  placeholder="Nhập mật khẩu mới"
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Nhập lại mật khẩu mới</label>
                <input
                  name="confirmPassword"
                  type="password"
                  value={passwordForm.confirmPassword}
                  onChange={handlePasswordChange}
                  style={styles.input}
                  placeholder="Nhập lại mật khẩu mới"
                />
              </div>

              <div style={styles.buttonRow}>
                <button
                  style={{
                    ...styles.saveButton,
                    opacity: passwordSaving ? 0.7 : 1,
                    cursor: passwordSaving ? "not-allowed" : "pointer",
                  }}
                  onClick={handleChangePassword}
                  disabled={passwordSaving}
                >
                  {passwordSaving ? "Đang đổi..." : "🔐 Cập nhật mật khẩu"}
                </button>

                <button
                  style={styles.cancelButton}
                  onClick={handleCancelPassword}
                  disabled={passwordSaving}
                >
                  Hủy
                </button>
              </div>
            </div>
          ) : (
            <>
              <div style={styles.panel}>
                <h3 style={styles.panelTitle}>📌 Quyền người dùng</h3>

                <div style={styles.taskGrid}>
                  <div style={styles.taskCard}>
                    <div style={styles.taskIcon}>📊</div>
                    <div>
                      <strong>Theo dõi môi trường ao</strong>
                      <p>Xem dữ liệu nhiệt độ, pH, độ mặn và oxy hòa tan</p>
                    </div>
                  </div>

                  <div style={styles.taskCard}>
                    <div style={styles.taskIcon}>🚰</div>
                    <div>
                      <strong>Điều khiển thiết bị</strong>
                      <p>Bật/tắt bơm xử lý trong chế độ thủ công</p>
                    </div>
                  </div>

                  <div style={styles.taskCard}>
                    <div style={styles.taskIcon}>🤖</div>
                    <div>
                      <strong>Sử dụng AI tự động</strong>
                      <p>Theo dõi cảnh báo và bật chế độ AI_AUTO khi cần</p>
                    </div>
                  </div>
                </div>
              </div>

              <div style={styles.panel}>
                <div style={styles.securityHeader}>
                  <div>
                    <h3 style={styles.panelTitle}>🔐 Bảo mật</h3>
                    <p style={styles.note}>
                      Bạn có thể đổi mật khẩu để bảo vệ tài khoản và dữ liệu ao
                      nuôi.
                    </p>
                  </div>

                  <button
                    style={styles.passwordButton}
                    onClick={() => setPasswordOpen(true)}
                  >
                    Đổi mật khẩu
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

const styles = {
  page: {
    width: "100%",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "24px",
    gap: "14px",
    flexWrap: "wrap",
  },

  title: {
    margin: 0,
    fontSize: "clamp(24px, 4vw, 30px)",
    fontWeight: "800",
    color: "#0f172a",
    lineHeight: "1.2",
  },

  subtitle: {
    marginTop: "6px",
    color: "#64748b",
    fontSize: "14px",
    lineHeight: "1.55",
  },

  editTopButton: {
    border: "none",
    background: "linear-gradient(135deg, #3b82f6, #06b6d4)",
    color: "white",
    padding: "12px 18px",
    borderRadius: "12px",
    cursor: "pointer",
    fontWeight: "700",
    boxShadow: "0 10px 22px rgba(59, 130, 246, 0.25)",
    whiteSpace: "nowrap",
  },

  container: {
    display: "grid",
    gridTemplateColumns: "minmax(280px, 420px) minmax(0, 1fr)",
    gap: "24px",
    alignItems: "start",
  },

  profileCard: {
    background: "white",
    borderRadius: "22px",
    boxShadow: "0 12px 30px rgba(15, 23, 42, 0.08)",
    overflow: "hidden",
    border: "1px solid #e2e8f0",
    minWidth: 0,
  },

  cover: {
    height: "110px",
    background:
      "linear-gradient(135deg, #3b82f6 0%, #06b6d4 50%, #22c55e 100%)",
  },

  avatarWrap: {
    display: "flex",
    justifyContent: "center",
    marginTop: "-48px",
  },

  avatar: {
    width: "96px",
    height: "96px",
    borderRadius: "50%",
    background: "linear-gradient(135deg, #0f172a, #334155)",
    color: "white",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "38px",
    fontWeight: "800",
    border: "5px solid white",
    boxShadow: "0 10px 25px rgba(15, 23, 42, 0.25)",
  },

  name: {
    textAlign: "center",
    margin: "14px 20px 4px",
    color: "#0f172a",
    fontSize: "clamp(20px, 4vw, 24px)",
    lineHeight: "1.25",
    wordBreak: "break-word",
  },

  email: {
    textAlign: "center",
    margin: 0,
    color: "#64748b",
    fontSize: "14px",
    padding: "0 18px",
    wordBreak: "break-word",
  },

  badgeRow: {
    display: "flex",
    justifyContent: "center",
    gap: "8px",
    flexWrap: "wrap",
    marginTop: "16px",
    padding: "0 16px",
  },

  roleBadge: {
    background: "#eff6ff",
    color: "#1d4ed8",
    padding: "7px 12px",
    borderRadius: "999px",
    fontSize: "13px",
    fontWeight: "700",
  },

  statusBadge: {
    background: "#dcfce7",
    color: "#15803d",
    padding: "7px 12px",
    borderRadius: "999px",
    fontSize: "13px",
    fontWeight: "700",
  },

  divider: {
    height: "1px",
    background: "#e2e8f0",
    margin: "22px 24px",
  },

  infoList: {
    padding: "0 24px 24px",
  },

  infoItem: {
    display: "flex",
    justifyContent: "space-between",
    gap: "12px",
    padding: "13px 0",
    borderBottom: "1px solid #f1f5f9",
    flexWrap: "wrap",
  },

  infoLabel: {
    color: "#64748b",
    fontSize: "14px",
    flexShrink: 0,
  },

  infoValue: {
    color: "#0f172a",
    fontSize: "14px",
    textAlign: "right",
    wordBreak: "break-word",
    minWidth: 0,
  },

  rightPanel: {
    display: "flex",
    flexDirection: "column",
    gap: "20px",
    minWidth: 0,
  },

  panel: {
    background: "white",
    borderRadius: "20px",
    padding: "clamp(18px, 4vw, 24px)",
    boxShadow: "0 12px 30px rgba(15, 23, 42, 0.07)",
    border: "1px solid #e2e8f0",
    minWidth: 0,
  },

  panelTitle: {
    margin: "0 0 18px",
    color: "#0f172a",
    fontSize: "clamp(18px, 3vw, 20px)",
    lineHeight: "1.3",
  },

  taskGrid: {
    display: "grid",
    gap: "14px",
  },

  taskCard: {
    display: "flex",
    gap: "14px",
    alignItems: "flex-start",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    padding: "16px",
    borderRadius: "14px",
    minWidth: 0,
  },

  taskIcon: {
    width: "44px",
    height: "44px",
    borderRadius: "12px",
    background: "#eff6ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "22px",
    flexShrink: 0,
  },

  formGroup: {
    marginBottom: "16px",
  },

  label: {
    display: "block",
    marginBottom: "7px",
    fontWeight: "700",
    color: "#334155",
    fontSize: "14px",
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #cbd5e1",
    borderRadius: "12px",
    padding: "12px 14px",
    fontSize: "14px",
    outline: "none",
    background: "#f8fafc",
  },

  buttonRow: {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
    marginTop: "8px",
  },

  saveButton: {
    border: "none",
    background: "#22c55e",
    color: "white",
    padding: "11px 16px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: "700",
  },

  cancelButton: {
    border: "none",
    background: "#e2e8f0",
    color: "#334155",
    padding: "11px 16px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: "700",
  },

  passwordButton: {
    border: "none",
    background: "#f59e0b",
    color: "white",
    padding: "11px 16px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: "700",
    whiteSpace: "nowrap",
  },

  securityHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "18px",
    flexWrap: "wrap",
  },

  note: {
    color: "#64748b",
    lineHeight: "1.6",
    margin: 0,
  },
};