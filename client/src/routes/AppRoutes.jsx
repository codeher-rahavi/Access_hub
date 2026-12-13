import { Navigate, Route, Routes } from 'react-router-dom'
import { ManagerLayout } from '../components/layout/ManagerLayout'
import { StudentLayout } from '../components/layout/StudentLayout'
import AiTutor from '../pages/ai/AiTutor'
import PdfWorkspace from '../pages/ai/PdfWorkspace'
import ForgotPassword from '../pages/auth/ForgotPassword'
import SignIn from '../pages/auth/SignIn'
import SignUp from '../pages/auth/SignUp'
import VerifyOtp from '../pages/auth/VerifyOtp'
import BorrowingDetails from '../pages/borrowing/BorrowingDetails'
import BorrowRequest from '../pages/borrowing/BorrowRequest'
import MyLoans from '../pages/borrowing/MyLoans'
import ManagerAuditLog from '../pages/manager/ManagerAuditLog'
import ManagerModeration from '../pages/manager/ManagerModeration'
import ManagerOverview from '../pages/manager/ManagerOverview'
import ManagerRatingsSettings from '../pages/manager/ManagerRatingsSettings'
import InAppMessaging from '../pages/messaging/InAppMessaging'
import ResourceDetail from '../pages/resources/ResourceDetail'
import ResourceDiscovery from '../pages/resources/ResourceDiscovery'
import ShareResource from '../pages/resources/ShareResource'
import ShareUploadResource from '../pages/resources/ShareUploadResource'
import ReputationAnalytics from '../pages/student/ReputationAnalytics'
import StudentProfile from '../pages/student/StudentProfile'

// Note: AuthLayout is imported by SignIn and SignUp directly and also supports <Outlet />
// for nested auth routes as additional auth screens are converted.

export function AppRoutes() {
  return (
    <Routes>
      {/* Auth Routes */}
      <Route path="/" element={<SignIn />} />
      <Route path="/sign-in" element={<SignIn />} />
      <Route path="/sign-up" element={<SignUp />} />
      <Route path="/verify-otp" element={<VerifyOtp />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />

      {/* Student Portal Routes (nested under StudentLayout) */}
      <Route element={<StudentLayout />}>
        <Route path="/discover" element={<ResourceDiscovery />} />
        <Route path="/resources/:id" element={<ResourceDetail />} />
        <Route path="/share" element={<ShareResource />} />
        <Route path="/share/upload" element={<ShareUploadResource />} />
        <Route path="/resources/:id/borrow" element={<BorrowRequest />} />
        <Route path="/my-loans" element={<MyLoans />} />
        <Route path="/loans/:id" element={<BorrowingDetails />} />
        <Route path="/messages" element={<InAppMessaging />} />
        <Route path="/profile" element={<StudentProfile />} />
        <Route path="/ai-tutor" element={<AiTutor />} />
        <Route path="/resources/:id/read" element={<PdfWorkspace />} />
        <Route path="/analytics" element={<ReputationAnalytics />} />
      </Route>

      {/* Manager Console Routes (nested under ManagerLayout) — frontend preview */}
      <Route
        path="/manager"
        element={
          <ManagerLayout
            manager={{ initials: 'DR', name: 'Dr. R. Vance' }}
            pendingResourcesCount={3}
            openDisputesCount={3}
          />
        }
      >
        <Route index element={<Navigate to="/manager/overview" replace />} />
        <Route path="overview" element={<ManagerOverview />} />
        <Route path="users" element={<ManagerModeration defaultTab="users" />} />
        <Route path="resources" element={<ManagerModeration defaultTab="resources" />} />
        <Route path="disputes" element={<ManagerModeration defaultTab="disputes" />} />
        <Route path="ratings" element={<ManagerRatingsSettings defaultTab="ratings" />} />
        <Route path="audit-log" element={<ManagerAuditLog />} />
        <Route path="settings" element={<ManagerRatingsSettings defaultTab="settings" />} />
      </Route>

      <Route path="*" element={<Navigate to="/sign-in" replace />} />
    </Routes>
  )
}
