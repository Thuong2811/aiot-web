import { BrowserRouter, Routes, Route } from "react-router-dom";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Control from "./pages/Control";
import AlertPage from "./pages/Alert";
import Register from "./pages/Register";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminLayout from "./components/AdminLayout";
import AdminDashboard from "./pages/admin/AdminDashboard";
import Users from "./pages/admin/Users";
import System from "./pages/admin/System";
import UserLayout from "./components/UserLayout";
import UserDashboard from "./pages/user/UserDashboard";
import UserControl from "./pages/user/UserControl";
import UserMonitoring from "./pages/user/UserMonitoring";
import UserHistory from "./pages/user/UserHistory";
import UserAccount from "./pages/user/UserAccount";
import AdminAlerts from "./pages/admin/AdminAlerts";
import AdminDevices from "./pages/admin/AdminDevices";
import AdminAccount from "./pages/admin/AdminAccount";
import AI from "./pages/admin/AI";
import TechnicianLayout from "./pages/technician/TechnicianLayout";
import TechnicianDashboard from "./pages/technician/TechnicianDashboard";
import TechnicianDevices from "./pages/technician/TechnicianDevices";
import TechnicianLogs from "./pages/technician/TechnicianLogs";
import TechnicianMaintenance from "./pages/technician/TechnicianMaintenance";
import TechnicianAccount from "./pages/technician/TechnicianAccount";
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Trang login */}
        <Route path="/" element={<Login />} />

        {/* Các trang sau login */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Navbar />
              <Dashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/control"
          element={
            <ProtectedRoute>
              <Navbar />
              <Control />
            </ProtectedRoute>
          }
        />

        <Route
          path="/alert"
          element={
            <ProtectedRoute>
              <Navbar />
              <AlertPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/register"
          element={<Register />}
        />

        <Route
  path="/admin/dashboard"
  element={
    <ProtectedRoute roleRequired="admin">
      <AdminLayout>
        <AdminDashboard />
      </AdminLayout>
    </ProtectedRoute>
  }
/>
 <Route
  path="/admin/alerts"
  element={
    <ProtectedRoute roleRequired="admin">
      <AdminLayout>
        <AdminAlerts />
      </AdminLayout>
    </ProtectedRoute>
  }
/>
<Route
  path="/admin/devices"
  element={
    <ProtectedRoute roleRequired="admin">
      <AdminLayout>
        <AdminDevices />
      </AdminLayout>
    </ProtectedRoute>
  }
/>
<Route
  path="/admin/AI"
  element={
    <ProtectedRoute roleRequired="admin">
      <AdminLayout>
        <AI />
      </AdminLayout>
    </ProtectedRoute>
  }
/>
<Route
  path="/admin/users"
  element={
    <ProtectedRoute roleRequired="admin">
      <AdminLayout>
        <Users />
      </AdminLayout>
    </ProtectedRoute>
  }
/>

<Route
  path="/admin/system"
  element={
    <ProtectedRoute roleRequired="admin">
      <AdminLayout>
        <System />
      </AdminLayout>
    </ProtectedRoute>
  }
/>
<Route
  path="/admin/profile"
  element={
    <ProtectedRoute roleRequired="admin">
      <AdminLayout>
        <AdminAccount />
      </AdminLayout>
    </ProtectedRoute>
  }
/>

<Route
  path="/technician/dashboard"
  element={
    <ProtectedRoute roleRequired="technician">
      <TechnicianLayout>
        <TechnicianDashboard />
      </TechnicianLayout>
    </ProtectedRoute>
  }
/>

<Route
  path="/technician/devices"
  element={
    <ProtectedRoute roleRequired="technician">
      <TechnicianLayout>
        <TechnicianDevices />
      </TechnicianLayout>
    </ProtectedRoute>
  }
/>

<Route
  path="/technician/logs"
  element={
    <ProtectedRoute roleRequired="technician">
      <TechnicianLayout>
        <TechnicianLogs />
      </TechnicianLayout>
    </ProtectedRoute>
  }
/>

<Route
  path="/technician/maintenance"
  element={
    <ProtectedRoute roleRequired="technician">
      <TechnicianLayout>
        <TechnicianMaintenance />
      </TechnicianLayout>
    </ProtectedRoute>
  }
/>
<Route
  path="/technician/account"
  element={
    <ProtectedRoute roleRequired="technician">
      <TechnicianLayout>
        <TechnicianAccount />
      </TechnicianLayout>
    </ProtectedRoute>
  }
/>
<Route
  path="/user/dashboard"
  element={
    <ProtectedRoute roleRequired="user">
      <UserLayout>
        <UserDashboard />
      </UserLayout>
    </ProtectedRoute>
  }
/>

<Route
  path="/user/control"
  element={
    <ProtectedRoute roleRequired="user">
      <UserLayout>
        <UserControl />
      </UserLayout>
    </ProtectedRoute>
  }
/>

<Route
  path="/user/monitoring"
  element={
    <ProtectedRoute roleRequired="user">
      <UserLayout>
        <UserMonitoring />
      </UserLayout>
    </ProtectedRoute>
  }
/>
<Route
  path="/user/history"
  element={
    <ProtectedRoute roleRequired="user">
      <UserLayout>
        <UserHistory />
      </UserLayout>
    </ProtectedRoute>
  }
/>
<Route
  path="/user/account"
  element={
    <ProtectedRoute roleRequired="user">
      <UserLayout>
        <UserAccount />
      </UserLayout>
    </ProtectedRoute>
  }
/>
      </Routes>
    </BrowserRouter>
  );
}
