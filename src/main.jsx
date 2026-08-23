import React, { lazy, Suspense } from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/react'
import { RequireGuest, OnboardingGate, AppGate } from './components/guards.jsx'
import AuthBootstrap from './components/AuthBootstrap.jsx'
import LoadingScreen from './components/LoadingScreen.jsx'
import './index.css'

const Landing = lazy(() => import('./pages/Landing.jsx'))
const Login = lazy(() => import('./pages/auth/Login.jsx'))
const Signup = lazy(() => import('./pages/auth/Signup.jsx'))
const ResetPassword = lazy(() => import('./pages/auth/ResetPassword.jsx'))
const UpdatePassword = lazy(() => import('./pages/auth/UpdatePassword.jsx'))
const Onboarding = lazy(() => import('./pages/Onboarding.jsx'))
const Privacy = lazy(() => import('./pages/legal/Privacy.jsx'))
const Terms = lazy(() => import('./pages/legal/Terms.jsx'))
const App = lazy(() => import('./App.jsx'))

function LazyPage({ Component }) {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <Component />
    </Suspense>
  )
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <Analytics />
      <SpeedInsights />
      <AuthBootstrap />
      <Routes>
        <Route path="/" element={<LazyPage Component={Landing} />} />
        <Route path="/privacy" element={<LazyPage Component={Privacy} />} />
        <Route path="/terms" element={<LazyPage Component={Terms} />} />
        <Route
          path="/login"
          element={
            <RequireGuest>
              <LazyPage Component={Login} />
            </RequireGuest>
          }
        />
        <Route
          path="/signup"
          element={
            <RequireGuest>
              <LazyPage Component={Signup} />
            </RequireGuest>
          }
        />
        <Route path="/reset-password" element={<LazyPage Component={ResetPassword} />} />
        <Route path="/update-password" element={<LazyPage Component={UpdatePassword} />} />
        <Route
          path="/onboarding"
          element={
            <OnboardingGate>
              <LazyPage Component={Onboarding} />
            </OnboardingGate>
          }
        />
        <Route
          path="/app"
          element={
            <AppGate>
              <LazyPage Component={App} />
            </AppGate>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>,
)