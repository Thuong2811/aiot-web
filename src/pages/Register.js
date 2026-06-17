// src/pages/Register.js

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import bg from "../assets/lg.jpg";
import { registerAPI } from "../api";

export default function Register() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: "",
    username: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: ""
  });

  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  const validateForm = () => {
    if (
      !form.fullName.trim() ||
      !form.username.trim() ||
      !form.email.trim() ||
      !form.phone.trim() ||
      !form.password.trim() ||
      !form.confirmPassword.trim()
    ) {
      alert("Vui lòng nhập đầy đủ thông tin");
      return false;
    }

    if (form.password !== form.confirmPassword) {
      alert("Mật khẩu xác nhận không khớp");
      return false;
    }

    if (form.password.length < 6) {
      alert("Mật khẩu nên có ít nhất 6 ký tự");
      return false;
    }

    return true;
  };

  const handleRegister = async () => {
    if (!validateForm()) return;

    try {
      setLoading(true);

      await registerAPI({
        fullName: form.fullName.trim(),
        username: form.username.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password.trim()

        // Không gửi role.
        // Backend mặc định tài khoản mới là USER/PENDING.
        // Admin sẽ duyệt và phân quyền sau.
      });

      alert("Đăng ký thành công. Tài khoản của bạn đang chờ Admin duyệt.");
      navigate("/");
    } catch (err) {
      alert(err.message || "Đăng ký thất bại");
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      handleRegister();
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.background}></div>
      <div style={styles.overlay}></div>

      <div style={styles.card}>
        <div style={styles.leftPanel}>
          <div style={styles.brand}>
            <div style={styles.logo}>AI</div>

            <div>
              <h1 style={styles.brandTitle}>AIoT Pond</h1>
              <p style={styles.brandSub}>Smart Aquaculture Monitoring</p>
            </div>
          </div>

          <div style={styles.intro}>
            <h2 style={styles.introTitle}>
              Hệ thống giám sát và điều khiển ao nuôi thông minh
            </h2>

            <p style={styles.introText}>
              Theo dõi cảm biến môi trường, phát hiện bất thường và hỗ trợ điều
              khiển máy bơm trong ao nuôi.
            </p>
          </div>

          <div style={styles.featureList}>
            <div style={styles.featureItem}>
              <span style={styles.featureIcon}>🌡</span>
              <span>Nhiệt độ, pH, độ mặn, DO</span>
            </div>

            <div style={styles.featureItem}>
              <span style={styles.featureIcon}>🚰</span>
              <span>Điều khiển 4 máy bơm</span>
            </div>

            <div style={styles.featureItem}>
              <span style={styles.featureIcon}>🤖</span>
              <span>AI phát hiện bất thường</span>
            </div>
          </div>
        </div>

        <div style={styles.formPanel}>
          <div style={styles.formHeader}>
            <div style={styles.mobileLogo}>AIoT</div>

            <h2 style={styles.title}>Tạo tài khoản</h2>

            <p style={styles.subtitle}>
              Đăng ký tài khoản mới. Vai trò và quyền truy cập sẽ được Admin xét
              duyệt sau.
            </p>
          </div>

          <div style={styles.formGrid}>
            <InputField
              label="Họ và tên"
              name="fullName"
              placeholder="Nguyễn Văn A"
              value={form.fullName}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
            />

            <InputField
              label="Tên đăng nhập"
              name="username"
              placeholder="nguyenvana"
              value={form.username}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
            />

            <InputField
              label="Email"
              name="email"
              type="email"
              placeholder="example@gmail.com"
              value={form.email}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
            />

            <InputField
              label="Số điện thoại"
              name="phone"
              placeholder="09xxxxxxxx"
              value={form.phone}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
            />

            <InputField
              label="Mật khẩu"
              name="password"
              type="password"
              placeholder="Nhập mật khẩu"
              value={form.password}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
            />

            <InputField
              label="Xác nhận mật khẩu"
              name="confirmPassword"
              type="password"
              placeholder="Nhập lại mật khẩu"
              value={form.confirmPassword}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
            />
          </div>

          <div style={styles.noticeBox}>
            <span style={styles.noticeIcon}>ℹ️</span>
            <span>
              Tài khoản sau khi đăng ký sẽ ở trạng thái <b>chờ duyệt</b>. Admin
              sẽ phân quyền người dùng hoặc kỹ thuật viên.
            </span>
          </div>

          <button
            style={{
              ...styles.button,
              opacity: loading ? 0.75 : 1,
              cursor: loading ? "not-allowed" : "pointer"
            }}
            onClick={handleRegister}
            disabled={loading}
          >
            {loading ? "Đang tạo tài khoản..." : "Đăng ký tài khoản"}
          </button>

          <p style={styles.loginText}>
            Đã có tài khoản?{" "}
            <span style={styles.loginLink} onClick={() => navigate("/")}>
              Đăng nhập ngay
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}

function InputField({
  label,
  name,
  type = "text",
  placeholder,
  value,
  onChange,
  onKeyDown
}) {
  return (
    <div style={styles.inputGroup}>
      <label style={styles.label}>{label}</label>

      <input
        type={type}
        name={name}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        onKeyDown={onKeyDown}
        style={styles.input}
      />
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    position: "relative",
    overflow: "hidden",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "32px",
    boxSizing: "border-box",
    fontFamily:
      "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
  },

  background: {
    position: "absolute",
    inset: 0,
    backgroundImage: `url(${bg})`,
    backgroundSize: "cover",
    backgroundPosition: "center",
    transform: "scale(1.04)"
  },

  overlay: {
    position: "absolute",
    inset: 0,
    background:
      "linear-gradient(135deg, rgba(15,23,42,0.82), rgba(14,116,144,0.68), rgba(6,78,59,0.72))"
  },

  card: {
    position: "relative",
    width: "min(980px, 100%)",
    minHeight: "620px",
    display: "grid",
    gridTemplateColumns: "0.95fr 1.05fr",
    borderRadius: "30px",
    overflow: "hidden",
    background: "rgba(255,255,255,0.96)",
    boxShadow: "0 28px 80px rgba(0,0,0,0.38)",
    border: "1px solid rgba(255,255,255,0.45)"
  },

  leftPanel: {
    padding: "42px",
    color: "white",
    background:
      "linear-gradient(160deg, rgba(15,23,42,0.96), rgba(14,116,144,0.92))",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    gap: "32px"
  },

  brand: {
    display: "flex",
    alignItems: "center",
    gap: "14px"
  },

  logo: {
    width: "54px",
    height: "54px",
    borderRadius: "17px",
    background: "rgba(255,255,255,0.16)",
    border: "1px solid rgba(255,255,255,0.28)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "20px",
    fontWeight: "900",
    letterSpacing: "0.04em"
  },

  brandTitle: {
    margin: 0,
    fontSize: "24px",
    fontWeight: "900"
  },

  brandSub: {
    margin: "4px 0 0",
    fontSize: "13px",
    color: "rgba(255,255,255,0.72)"
  },

  intro: {
    marginTop: "34px"
  },

  introTitle: {
    margin: 0,
    fontSize: "34px",
    lineHeight: "1.18",
    fontWeight: "900",
    letterSpacing: "-0.03em"
  },

  introText: {
    margin: "18px 0 0",
    color: "rgba(255,255,255,0.78)",
    fontSize: "15px",
    lineHeight: "1.7"
  },

  featureList: {
    display: "grid",
    gap: "12px"
  },

  featureItem: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    padding: "13px 14px",
    borderRadius: "16px",
    background: "rgba(255,255,255,0.12)",
    border: "1px solid rgba(255,255,255,0.16)",
    color: "rgba(255,255,255,0.9)",
    fontSize: "14px",
    fontWeight: "700"
  },

  featureIcon: {
    width: "34px",
    height: "34px",
    borderRadius: "12px",
    background: "rgba(255,255,255,0.16)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center"
  },

  formPanel: {
    padding: "42px",
    background: "white",
    color: "#0f172a"
  },

  formHeader: {
    textAlign: "left",
    marginBottom: "24px"
  },

  mobileLogo: {
    display: "none"
  },

  title: {
    margin: 0,
    fontSize: "30px",
    fontWeight: "900",
    letterSpacing: "-0.02em",
    color: "#0f172a"
  },

  subtitle: {
    margin: "9px 0 0",
    color: "#64748b",
    fontSize: "14px",
    lineHeight: "1.6"
  },

  formGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "16px"
  },

  inputGroup: {
    display: "flex",
    flexDirection: "column",
    gap: "7px"
  },

  label: {
    fontSize: "13px",
    fontWeight: "800",
    color: "#334155"
  },

  input: {
    width: "100%",
    height: "46px",
    padding: "0 14px",
    borderRadius: "13px",
    border: "1px solid #dbe3ef",
    background: "#f8fafc",
    color: "#0f172a",
    outline: "none",
    boxSizing: "border-box",
    fontSize: "14px",
    transition: "0.2s"
  },

  noticeBox: {
    marginTop: "18px",
    display: "flex",
    alignItems: "flex-start",
    gap: "10px",
    padding: "13px 14px",
    borderRadius: "15px",
    background: "#eff6ff",
    border: "1px solid #bfdbfe",
    color: "#1e40af",
    fontSize: "13px",
    lineHeight: "1.55"
  },

  noticeIcon: {
    flexShrink: 0
  },

  button: {
    width: "100%",
    height: "48px",
    marginTop: "18px",
    border: "none",
    borderRadius: "14px",
    color: "white",
    fontSize: "15px",
    fontWeight: "900",
    background: "linear-gradient(135deg, #0891b2, #2563eb)",
    boxShadow: "0 14px 26px rgba(37,99,235,0.25)"
  },

  loginText: {
    margin: "20px 0 0",
    textAlign: "center",
    color: "#64748b",
    fontSize: "14px"
  },

  loginLink: {
    color: "#2563eb",
    fontWeight: "900",
    cursor: "pointer"
  }
};