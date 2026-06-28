import { useEffect, useState } from "react";
import {
  getUsers,
  getPendingUsers,
  getDevices,
  getAILogs,
  getPonds,
  getPondAccessList,
  assignPondAccess,
  revokePondAccess,
  approveUser,
  rejectUser,
  lockUser,
  unlockUser,
  updateUserRole
} from "../../api";

export default function Users() {
  const [users, setUsers] = useState([]);
  const [devices, setDevices] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [ponds, setPonds] = useState([]);

  const [selectedUser, setSelectedUser] = useState(null);
  const [showDetail, setShowDetail] = useState(false);
  const [loading, setLoading] = useState(false);

  // Ao đang chọn tạm để chuẩn bị gán
  const [selectedPonds, setSelectedPonds] = useState({});

  // Quyền ao đang chọn tạm
  const [selectedAccessTypes, setSelectedAccessTypes] = useState({});

  // Ao đã được gán thật từ backend
  const [assignedPonds, setAssignedPonds] = useState({});

  const getDefaultAccessTypeByRole = (role) => {
    const value = String(role || "").toUpperCase();

    if (value === "TECHNICIAN") return "READ_WRITE";
    if (value === "USER") return "OWNER";

    return "READ_ONLY";
  };

  const loadAssignedPonds = async (pondList) => {
    try {
      const map = {};

      for (const pond of pondList) {
        try {
          const accessList = await getPondAccessList(pond.id);

          accessList.forEach((item) => {
            const userId = item.user?.id;

            if (!userId) return;

            if (!map[userId]) {
              map[userId] = [];
            }

            map[userId].push({
              pondId: item.pond?.id || pond.id,
              pondName: item.pond?.name || pond.name || `Ao ${pond.id}`,
              accessType: item.accessType || "READ_ONLY",
              accessId: item.id,
              userId
            });
          });
        } catch (err) {
          console.warn("Không lấy được quyền ao:", pond.id, err);
        }
      }

      setAssignedPonds(map);
    } catch (err) {
      console.error("Lỗi load quyền ao:", err);
    }
  };

  const load = async () => {
    try {
      setLoading(true);

      const allUsers = await getUsers().catch(() => []);
      const pendingUsers = await getPendingUsers().catch(() => []);

      const mergedUsers = [
        ...pendingUsers,
        ...allUsers.filter(
          (user) => !pendingUsers.some((pending) => pending.id === user.id)
        )
      ];

      const d = await getDevices().catch(() => []);
      const a = await getAILogs().catch(() => []);
      const p = await getPonds().catch(() => []);

      setUsers(mergedUsers);
      setDevices(d);
      setAlerts(a);
      setPonds(p);

      await loadAssignedPonds(p);

      setSelectedUser((prev) => {
        if (!prev) return null;
        return mergedUsers.find((item) => item.id === prev.id) || prev;
      });
    } catch (err) {
      alert(err.message || "Không tải được dữ liệu người dùng");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const getUserAssignedPonds = (userId) => {
  return assignedPonds[userId] || [];
};

const getUserDevices = (userName) => {
  return devices.filter((d) => d.user === userName);
};
  const getUserAlerts = (userName) => {
    return alerts.filter((a) => a.user === userName && a.type !== "normal");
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

  const getStatusText = (status, active, approvalStatus) => {
    const value = normalizeStatus(status, active, approvalStatus);

    if (value === "active") return "Đang hoạt động";
    if (value === "pending") return "Chờ Admin duyệt";
    if (value === "locked") return "Đã khóa";
    if (value === "rejected") return "Đã từ chối";

    return "Chờ Admin duyệt";
  };

  const getStatusColor = (status, active, approvalStatus) => {
    const value = normalizeStatus(status, active, approvalStatus);

    if (value === "active") return "#22c55e";
    if (value === "pending") return "#f59e0b";
    if (value === "locked") return "#ef4444";
    if (value === "rejected") return "#991b1b";

    return "#f59e0b";
  };

  const getRoleText = (role) => {
    const value = String(role || "").toUpperCase();

    if (value === "ADMIN") return "Quản trị viên";
    if (value === "TECHNICIAN") return "Kỹ thuật viên";
    if (value === "USER") return "Người dùng";

    return "Người dùng";
  };

  const updateUserOnUI = (id, updatedData) => {
    setUsers((prev) =>
      prev.map((u) =>
        String(u.id) === String(id)
          ? {
              ...u,
              ...updatedData
            }
          : u
      )
    );

    setSelectedUser((prev) =>
      prev && String(prev.id) === String(id)
        ? {
            ...prev,
            ...updatedData
          }
        : prev
    );
  };

  const handleTogglePond = (userId, pondId) => {
    setSelectedPonds((prev) => {
      const current = prev[userId] || [];
      const exists = current.includes(pondId);

      return {
        ...prev,
        [userId]: exists
          ? current.filter((id) => id !== pondId)
          : [...current, pondId]
      };
    });
  };

  const clearSelectedPonds = (userId) => {
    setSelectedPonds((prev) => ({
      ...prev,
      [userId]: []
    }));
  };

  const handleApprove = async (user) => {
    if (!window.confirm("Bạn có chắc muốn duyệt tài khoản này?")) return;

    const role = String(user.role || "USER").toUpperCase();

    const pondIds = selectedPonds[user.id] || [];

    const accessType =
      selectedAccessTypes[user.id] || getDefaultAccessTypeByRole(role);

    if (role !== "ADMIN" && pondIds.length === 0) {
      alert("Vui lòng chọn ít nhất 1 ao để gán cho tài khoản này.");
      return;
    }

    const approveData = {
      role,
      pondIds,
      deviceIds: [],
      accessType
    };

    try {
      console.log("===== DUYỆT USER TỪ FRONTEND =====");
      console.log("User:", user);
      console.log("Payload:", approveData);

      await approveUser(user.id, approveData);

      updateUserOnUI(user.id, {
        status: "approved",
        active: true,
        approvalStatus: "APPROVED"
      });

      clearSelectedPonds(user.id);

      await load();

      alert("Đã duyệt tài khoản và gán ao thành công");
    } catch (err) {
      alert(err.message || "Duyệt tài khoản thất bại");
    }
  };

  const handleReject = async (id) => {
    if (!window.confirm("Bạn có chắc muốn từ chối tài khoản này?")) return;

    try {
      await rejectUser(id);

      updateUserOnUI(id, {
        status: "rejected",
        active: false,
        approvalStatus: "REJECTED"
      });

      await load();

      alert("Đã từ chối tài khoản");
    } catch (err) {
      alert(err.message || "Từ chối tài khoản thất bại");
    }
  };

  const handleLock = async (user) => {
    if (
      !window.confirm(
        `Bạn có chắc muốn khóa tài khoản ${user.name || user.fullName}?`
      )
    ) {
      return;
    }

    try {
      console.log("User đang khóa:", user);

      await lockUser(user.id, "Người dùng không còn quản lý ao này");

      updateUserOnUI(user.id, {
        status: "locked",
        active: false,
        approvalStatus: "APPROVED"
      });

      await load();

      alert("Đã khóa tài khoản");
    } catch (err) {
      console.error("Lỗi khi khóa user:", err);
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
      await unlockUser(id, "Mở lại tài khoản cho người dùng");

      updateUserOnUI(id, {
        status: "approved",
        active: true,
        approvalStatus: "APPROVED"
      });

      await load();

      alert("Đã mở khóa tài khoản");
    } catch (err) {
      alert(err.message || "Mở khóa tài khoản thất bại");
    }
  };

  const handleChangeRole = async (id, role) => {
    try {
      await updateUserRole(id, role);

      updateUserOnUI(id, {
        role: role.toLowerCase()
      });

      setSelectedAccessTypes((prev) => ({
        ...prev,
        [id]: getDefaultAccessTypeByRole(role)
      }));

      alert("Đã cập nhật vai trò");
      await load();
    } catch (err) {
      alert(err.message || "Cập nhật vai trò thất bại");
    }
  };

  const handleAssignMorePonds = async (user) => {
    const pondIds = selectedPonds[user.id] || [];
    const accessType =
      selectedAccessTypes[user.id] || getDefaultAccessTypeByRole(user.role);

    if (pondIds.length === 0) {
      alert("Vui lòng chọn ít nhất 1 ao để gán.");
      return;
    }

    try {
      for (const pondId of pondIds) {
        await assignPondAccess({
          pondId,
          username: user.username,
          accessType
        });
      }

      clearSelectedPonds(user.id);

      await load();

      alert("Đã gán ao thành công.");
    } catch (err) {
      alert(err.message || "Không gán được ao.");
    }
  };

  const handleRevokePondAccess = async (pondId, userId) => {
    if (!window.confirm("Bạn có chắc muốn gỡ quyền ao này?")) return;

    try {
      await revokePondAccess(pondId, userId);
      await load();
      alert("Đã gỡ quyền ao.");
    } catch (err) {
      alert(err.message || "Không gỡ được quyền ao.");
    }
  };

  const renderAssignedPonds = (user) => {
    const list = assignedPonds[user.id] || [];
const isLocked =
  normalizeStatus(user.status, user.active, user.approvalStatus) === "locked";
    return (
      <>
        <h4>Ao đang được gán</h4>

        {list.length === 0 ? (
          <p style={styles.smallText}>
            Người dùng này chưa được gán ao nào.
          </p>
        ) : (
          <div style={styles.assignedPondList}>
            {list.map((item) => (
              <div
                key={`${item.pondId}-${item.accessType}-${item.accessId || ""}`}
                style={{
  ...styles.assignedPondItem,
  opacity: isLocked ? 0.65 : 1,
  borderColor: isLocked ? "#fecaca" : "#e2e8f0",
  background: isLocked ? "#fef2f2" : "#f8fafc",
}}
              >
                <div>
                  <b>{item.pondName}</b>
                  <br />
                  <span style={styles.smallText}>
                    Quyền: {item.accessType}
                  </span>
                  {isLocked && (
  <>
    <br />
    <span style={styles.lockedPondText}>
      Tài khoản đang khóa, quyền ao tạm thời không hoạt động
    </span>
  </>
)}
                </div>

                <button
                  style={styles.removeAccessButton}
                  onClick={() => handleRevokePondAccess(item.pondId, user.id)}
                >
                  Gỡ
                </button>
              </div>
            ))}
          </div>
        )}
      </>
    );
  };
const getAvailablePondsForUser = (user) => {
  const assigned = assignedPonds[user.id] || [];

  const assignedPondIds = assigned.map((item) => Number(item.pondId));

  return ponds.filter((pond) => !assignedPondIds.includes(Number(pond.id)));
};
  const renderPondPicker = (user, title, buttonText, onSave) => {
    const role = String(user.role || "USER").toUpperCase();

    if (role === "ADMIN") {
      return (
        <>
          <h4>{title}</h4>
          <p style={styles.smallText}>
            Admin không cần gán ao, có quyền xem toàn bộ hệ thống.
          </p>
        </>
      );
    }

    return (
      <>
        <h4>{title}</h4>

        <p style={styles.smallText}>
          Chọn ao mà tài khoản này được phép quản lý hoặc vận hành.
        </p>

        <div style={styles.detailPondList}>
  {getAvailablePondsForUser(user).length === 0 ? (
    <p style={styles.smallText}>
      Tất cả ao hiện có đã được gán cho người dùng này.
    </p>
    ) : (
    getAvailablePondsForUser(user).map((pond) => (
      <label key={pond.id} style={styles.checkboxItem}>
        <input
          type="checkbox"
          checked={(selectedPonds[user.id] || []).includes(pond.id)}
          onChange={() => handleTogglePond(user.id, pond.id)}
        />
        {pond.name || `Ao ${pond.id}`}
      </label>
    ))
  )}
</div>

        <div style={styles.selectedPondBox}>
          <b>Ao đã chọn:</b>{" "}
          {(selectedPonds[user.id] || []).length === 0 ? (
            <span style={styles.smallText}>Chưa chọn ao nào</span>
          ) : (
            (selectedPonds[user.id] || [])
              .map((pondId) => {
                const pond = ponds.find((p) => p.id === pondId);
                return pond?.name || `Ao ${pondId}`;
              })
              .join(", ")
          )}
        </div>

        <div style={{ marginTop: "12px" }}>
          <b>Quyền ao:</b>
          <br />
          <select
            style={{
              ...styles.select,
              marginTop: "8px",
              width: "100%"
            }}
            value={
              selectedAccessTypes[user.id] ||
              getDefaultAccessTypeByRole(user.role)
            }
            onChange={(e) =>
              setSelectedAccessTypes((prev) => ({
                ...prev,
                [user.id]: e.target.value
              }))
            }
          >
            <option value="OWNER">OWNER - Chủ ao</option>
            <option value="READ_WRITE">READ_WRITE - Xem và điều khiển</option>
            <option value="READ_ONLY">READ_ONLY - Chỉ xem</option>
          </select>
        </div>

        {buttonText && (
          <button
            style={{
              ...styles.approveButton,
              marginTop: "12px",
              width: "100%"
            }}
            onClick={onSave}
          >
            {buttonText}
          </button>
        )}
      </>
    );
  };

  return (
    <div>
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>👤 Quản lý người dùng</h2>
          <p style={styles.subtitle}>
            Duyệt tài khoản mới, phân quyền ao nuôi, khóa và mở khóa người dùng
          </p>
        </div>

        <button style={styles.refreshButton} onClick={load} disabled={loading}>
          {loading ? "Đang tải..." : "Tải lại"}
        </button>
      </div>

      <div style={styles.container}>
        <div style={styles.list}>
          {loading && users.length === 0 ? (
            <p>Đang tải dữ liệu...</p>
          ) : (
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Tên</th>
                  <th style={styles.th}>Email</th>
                  <th style={styles.th}>Vai trò</th>
                  <th style={styles.th}>Ao được gán</th>
                  <th style={styles.th}>Trạng thái</th>
                  <th style={styles.th}>Hành động</th>
                </tr>
              </thead>

              <tbody>
                {users.length === 0 ? (
                  <tr>
                    <td style={styles.emptyCell} colSpan="6">
                      Chưa có người dùng nào
                    </td>
                  </tr>
                ) : (
                  users.map((u) => {
                    const status = normalizeStatus(
                      u.status,
                      u.active,
                      u.approvalStatus
                    );

                    const currentRole = String(u.role || "USER").toUpperCase();

                    return (
                      <tr
                        key={u.id}
                        style={{
                          ...styles.row,
                          background:
                            selectedUser?.id === u.id ? "#f8fafc" : "white"
                        }}
                        onClick={() => {
                          setSelectedUser(u);
                          setShowDetail(true);
                        }}
                      >
                        <td style={styles.td}>
                          <b>{u.name || u.fullName}</b>
                          <br />
                          <span style={styles.smallText}>@{u.username}</span>
                        </td>

                        <td style={styles.td}>
                          {u.email || "Chưa có email"}
                        </td>

                        <td style={styles.td}>
                          <select
                            style={styles.select}
                            value={currentRole}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) =>
                              handleChangeRole(u.id, e.target.value)
                            }
                          >
                            <option value="USER">Người dùng</option>
                            <option value="TECHNICIAN">Kỹ thuật viên</option>
                            <option value="ADMIN">Quản trị viên</option>
                          </select>
                        </td>

                        
                     <td style={styles.td}>
  <span>
    {getUserAssignedPonds(u.id).length} ao
  </span>

  {status === "locked" && getUserAssignedPonds(u.id).length > 0 && (
    <div style={styles.lockedPondText}>Tạm khóa quyền truy cập</div>
  )}
</td>
                        <td style={styles.td}>
                          <span
                            style={{
                              ...styles.badge,
                              background: getStatusColor(
                                u.status,
                                u.active,
                                u.approvalStatus
                              )
                            }}
                          >
                            {getStatusText(
                              u.status,
                              u.active,
                              u.approvalStatus
                            )}
                          </span>
                        </td>

                        <td
                          style={styles.td}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div style={styles.actionGroup}>
                            {status === "pending" && (
                              <>
                                <button
                                  style={styles.approveButton}
                                  onClick={() => {
                                    setSelectedUser(u);
                                    setShowDetail(true);
                                  }}
                                >
                                  Chi tiết duyệt
                                </button>

                                <button
                                  style={styles.rejectButton}
                                  onClick={() => handleReject(u.id)}
                                >
                                  Từ chối
                                </button>
                              </>
                            )}

                            {status === "active" && (
                              <button
                                style={styles.lockButton}
                                onClick={() => handleLock(u)}
                              >
                                Khóa
                              </button>
                            )}

                            {status === "locked" && (
                              <button
                                style={styles.unlockButton}
                                onClick={() => handleUnlock(u)}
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
          )}
        </div>

        <div style={showDetail && selectedUser ? styles.detail : styles.detailCollapsed}>
          {showDetail && selectedUser ? (
            <>
              <div style={styles.detailHeader}>
                <h3 style={styles.detailTitle}>Chi tiết người dùng</h3>

                <button
                  style={styles.closeDetailButton}
                  onClick={() => {
                    setShowDetail(false);
                    setSelectedUser(null);
                  }}
                >
                  Đóng
                </button>
              </div>

              <div style={styles.avatar}>
                {(selectedUser.name || selectedUser.fullName || "U")
                  .charAt(0)
                  .toUpperCase()}
              </div>

              <p>
                <b>Tên:</b> {selectedUser.name || selectedUser.fullName}
              </p>

              <p>
                <b>Tên đăng nhập:</b> {selectedUser.username}
              </p>

              <p>
                <b>Email:</b> {selectedUser.email || "Chưa có email"}
              </p>

              <p>
                <b>Số điện thoại:</b>{" "}
                {selectedUser.phone || "Chưa cập nhật"}
              </p>

              <p>
                <b>Vai trò:</b> {getRoleText(selectedUser.role)}
              </p>

              <p>
                <b>Trạng thái:</b>{" "}
                <span
                  style={{
                    ...styles.badge,
                    background: getStatusColor(
                      selectedUser.status,
                      selectedUser.active,
                      selectedUser.approvalStatus
                    )
                  }}
                >
                  {getStatusText(
                    selectedUser.status,
                    selectedUser.active,
                    selectedUser.approvalStatus
                  )}
                </span>
              </p>

             <p>
  <b>Số ao được gán:</b>{" "}
  {getUserAssignedPonds(selectedUser.id).length}
</p>

              <hr />

              {renderAssignedPonds(selectedUser)}

              {normalizeStatus(
                selectedUser.status,
                selectedUser.active,
                selectedUser.approvalStatus
              ) === "pending" && (
                <>
                  <hr />

                  {renderPondPicker(
                    selectedUser,
                    "Gán ao khi duyệt",
                    "Duyệt tài khoản và gán ao",
                    () => handleApprove(selectedUser)
                  )}
                </>
              )}

              {normalizeStatus(
                selectedUser.status,
                selectedUser.active,
                selectedUser.approvalStatus
              ) === "active" &&
                String(selectedUser.role || "").toUpperCase() !== "ADMIN" && (
                  <>
                    <hr />

                    {renderPondPicker(
                      selectedUser,
                      "Gán thêm ao",
                      "Lưu gán ao",
                      () => handleAssignMorePonds(selectedUser)
                    )}
                  </>
                )}

              <hr />

              <h4>Thao tác tài khoản</h4>

              <div style={styles.actionGroup}>
                {normalizeStatus(
                  selectedUser.status,
                  selectedUser.active,
                  selectedUser.approvalStatus
                ) === "active" && (
                  <button
                    style={styles.lockButton}
                    onClick={() => handleLock(selectedUser)}
                  >
                    Khóa tài khoản
                  </button>
                )}

                {normalizeStatus(
                  selectedUser.status,
                  selectedUser.active,
                  selectedUser.approvalStatus
                ) === "locked" && (
                  <button
                    style={styles.unlockButton}
                    onClick={() => handleUnlock(selectedUser)}
                  >
                    Mở khóa tài khoản
                  </button>
                )}

                {normalizeStatus(
                  selectedUser.status,
                  selectedUser.active,
                  selectedUser.approvalStatus
                ) === "pending" && (
                  <button
                    style={styles.rejectButton}
                    onClick={() => handleReject(selectedUser.id)}
                  >
                    Từ chối tài khoản
                  </button>
                )}
              </div>

              <hr />

              <h4>Thiết bị trong hệ thống</h4>

              {getUserDevices(selectedUser.name || selectedUser.fullName)
                .length === 0 ? (
                <p style={styles.smallText}>
                 Thiết bị không được gán trực tiếp cho người dùng. Người dùng được phân quyền theo ao.
                </p>
              ) : (
                <ul>
                  {getUserDevices(
                    selectedUser.name || selectedUser.fullName
                  ).map((d) => (
                    <li key={d.id}>
                      {d.name} -{" "}
                      <span
                        style={{
                          color: d.status === "online" ? "#22c55e" : "#ef4444"
                        }}
                      >
                        {d.status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              <h4>Cảnh báo gần đây</h4>

              {getUserAlerts(selectedUser.name || selectedUser.fullName)
                .length === 0 ? (
                <p style={styles.smallText}>
                  Chưa có cảnh báo bất thường gần đây.
                </p>
              ) : (
                <ul>
                  {getUserAlerts(selectedUser.name || selectedUser.fullName)
                    .slice(0, 3)
                    .map((a, i) => (
                      <li key={i}>
                        {a.alert} ({a.time})
                      </li>
                    ))}
                </ul>
              )}
            </>
          ) : (
            <div style={styles.collapsedContent}>
  <div style={styles.collapsedIcon}>👤</div>
  <div style={styles.collapsedTitle}>Chi tiết</div>
  <p style={styles.collapsedText}>Chọn user</p>
</div>
          )}
        </div>
      </div>
    </div>
  );
}

const styles = {
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "12px",
    flexWrap: "wrap",
    marginBottom: "20px"
  },

  title: {
    margin: 0,
    color: "#0f172a"
  },

  subtitle: {
    marginTop: "6px",
    color: "#64748b"
  },

  refreshButton: {
    padding: "10px 16px",
    border: "none",
    borderRadius: "10px",
    background: "#0f172a",
    color: "white",
    fontWeight: "700",
    cursor: "pointer"
  },

  container: {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto",
  gap: "20px",
  alignItems: "start"
},

  list: {
    background: "white",
    padding: "18px",
    borderRadius: "14px",
    boxShadow: "0 5px 15px rgba(0,0,0,0.08)",
    overflowX: "auto"
  },

detail: {
  background: "white",
  padding: "22px",
  borderRadius: "14px",
  boxShadow: "0 5px 15px rgba(0,0,0,0.08)",
  width: "380px",
  maxHeight: "calc(100vh - 150px)",
  overflowY: "auto",
  position: "sticky",
  top: "20px",
  transition: "all 0.25s ease"
},
  detailCollapsed: {
  background: "white",
  padding: "12px",
  borderRadius: "14px",
  boxShadow: "0 5px 15px rgba(0,0,0,0.08)",
  color: "#64748b",
  width: "150px",
  minHeight: "70px",
  position: "sticky",
  top: "20px",
  transition: "all 0.25s ease",
  overflow: "hidden"
},
  detailHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "10px"
  },

  detailTitle: {
    marginTop: 0,
    color: "#0f172a"
  },

  closeDetailButton: {
    border: "none",
    borderRadius: "8px",
    background: "#e2e8f0",
    color: "#334155",
    padding: "7px 10px",
    fontWeight: "700",
    cursor: "pointer"
  },

  avatar: {
    width: "70px",
    height: "70px",
    borderRadius: "50%",
    background: "linear-gradient(135deg,#3b82f6,#06b6d4)",
    color: "white",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "28px",
    fontWeight: "700",
    marginBottom: "16px"
  },

  table: {
    width: "100%",
    borderCollapse: "collapse"
  },

  th: {
    textAlign: "left",
    padding: "12px",
    background: "#f1f5f9",
    color: "#334155",
    fontSize: "14px",
    borderBottom: "1px solid #e2e8f0",
    whiteSpace: "nowrap"
  },

  td: {
    padding: "12px",
    borderBottom: "1px solid #e2e8f0",
    color: "#334155",
    verticalAlign: "middle"
  },

  row: {
    cursor: "pointer"
  },

  emptyCell: {
    padding: "24px",
    textAlign: "center",
    color: "#64748b"
  },

  smallText: {
    color: "#64748b",
    fontSize: "13px"
  },

  badge: {
    padding: "6px 10px",
    borderRadius: "999px",
    color: "white",
    fontSize: "12px",
    fontWeight: "700",
    whiteSpace: "nowrap"
  },

  select: {
    padding: "8px 10px",
    borderRadius: "8px",
    border: "1px solid #cbd5e1",
    outline: "none",
    background: "white"
  },

  detailPondList: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    marginTop: "10px"
  },

  checkboxItem: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    fontSize: "13px",
    color: "#334155",
    cursor: "pointer",
    padding: "8px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "8px"
  },

  selectedPondBox: {
    marginTop: "12px",
    padding: "10px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "10px",
    color: "#334155",
    fontSize: "14px"
  },

  assignedPondList: {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    marginTop: "10px"
  },

  assignedPondItem: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "10px",
    padding: "10px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "10px"
  },

  actionGroup: {
    display: "flex",
    gap: "8px",
    flexWrap: "wrap"
  },

  approveButton: {
    padding: "7px 10px",
    border: "none",
    borderRadius: "8px",
    background: "#16a34a",
    color: "white",
    fontWeight: "700",
    cursor: "pointer"
  },

  rejectButton: {
    padding: "7px 10px",
    border: "none",
    borderRadius: "8px",
    background: "#ef4444",
    color: "white",
    fontWeight: "700",
    cursor: "pointer"
  },

  lockButton: {
    padding: "7px 10px",
    border: "none",
    borderRadius: "8px",
    background: "#f97316",
    color: "white",
    fontWeight: "700",
    cursor: "pointer"
  },

  unlockButton: {
    padding: "7px 10px",
    border: "none",
    borderRadius: "8px",
    background: "#0284c7",
    color: "white",
    fontWeight: "700",
    cursor: "pointer"
  },

  removeAccessButton: {
    padding: "6px 10px",
    border: "none",
    borderRadius: "8px",
    background: "#dc2626",
    color: "white",
    fontWeight: "700",
    cursor: "pointer"
  },
  collapsedContent: {
  textAlign: "center"
},

collapsedIcon: {
  fontSize: "24px",
  marginBottom: "6px"
},

collapsedTitle: {
  fontWeight: "700",
  color: "#0f172a",
  fontSize: "14px"
},
lockedPondText: {
  marginTop: "4px",
  color: "#dc2626",
  fontSize: "12px",
  fontWeight: "700"
},

collapsedText: {
  margin: "4px 0 0",
  fontSize: "12px",
  color: "#64748b"
}

};
