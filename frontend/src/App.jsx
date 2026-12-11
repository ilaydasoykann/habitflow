import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import AppLayout from './components/layout/AppLayout'
import { LogoMark } from './components/Logo'
import { useAuth } from './context/AuthContext'
import Landing from './pages/Landing'
import { Login, Register } from './pages/Auth'
import NotFound from './pages/NotFound'

// Everything behind the login is split into its own chunks so the landing page loads fast.
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Habits = lazy(() => import('./pages/Habits'))
const Calendar = lazy(() => import('./pages/Calendar'))
const Goals = lazy(() => import('./pages/Goals'))
const Analytics = lazy(() => import('./pages/Analytics'))
const MoodLab = lazy(() => import('./pages/MoodLab'))
const Wrapped = lazy(() => import('./pages/Wrapped'))
const Achievements = lazy(() => import('./pages/Achievements'))
const Leaderboard = lazy(() => import('./pages/Leaderboard'))
const Settings = lazy(() => import('./pages/Settings'))
const Report = lazy(() => import('./pages/Report'))
const Onboarding = lazy(() => import('./pages/Onboarding'))

function Splash() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <LogoMark className="h-12 w-12 animate-pulse" />
    </div>
  )
}

/** Redirects to /login when signed out; sends brand-new users through onboarding first. */
function Protected({ children, allowUnonboarded = false }) {
  const { user, ready } = useAuth()
  const loc = useLocation()
  if (!ready) return <Splash />
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />
  if (!allowUnonboarded && user.prefs?.onboarded === false) return <Navigate to="/onboarding" replace />
  return children
}

export default function App() {
  return (
    <Suspense fallback={<Splash />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route
          path="/onboarding"
          element={
            <Protected allowUnonboarded>
              <Onboarding />
            </Protected>
          }
        />
        <Route
          path="/app"
          element={
            <Protected>
              <AppLayout />
            </Protected>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="habits" element={<Habits />} />
          <Route path="calendar" element={<Calendar />} />
          <Route path="goals" element={<Goals />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="mood" element={<MoodLab />} />
          <Route path="wrapped" element={<Wrapped />} />
          <Route path="achievements" element={<Achievements />} />
          <Route path="leaderboard" element={<Leaderboard />} />
          <Route path="settings" element={<Settings />} />
          <Route path="report" element={<Report />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  )
}
