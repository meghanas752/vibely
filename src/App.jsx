import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import Home from './pages/Home'
import Login from './pages/Login'
import Signup from './pages/Signup'
import ForgotPassword from './pages/ForgotPassword'
import Privacy from './pages/Privacy'
import Terms from './pages/Terms'
import NotFound from './pages/NotFound'
import Onboarding from './pages/Onboarding'
import Picks from './pages/Picks'
import Matches from './pages/Matches'
import Chat from './pages/Chat'
import Likes from './pages/Likes'
import Premium from './pages/Premium'
import Settings from './pages/Settings'
import AccountStatus from './pages/AccountStatus'
import Verify from './pages/Verify'
import Admin from './pages/Admin'
import Meetups from './pages/Meetups'
const protect = (page) => <ProtectedRoute>{page}</ProtectedRoute>

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public pages */}
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />

          {/* Pages that need login */}
          <Route path="/onboarding" element={protect(<Onboarding />)} />
          <Route path="/picks" element={protect(<Picks />)} />
          <Route path="/matches" element={protect(<Matches />)} />
          <Route path="/chat/:matchId" element={protect(<Chat />)} />
          <Route path="/likes" element={protect(<Likes />)} />
          <Route path="/premium" element={protect(<Premium />)} />
          <Route path="/settings" element={protect(<Settings />)} />
          <Route path="/verify" element={protect(<Verify />)} />
          <Route path="/account-status" element={protect(<AccountStatus />)} />
          <Route path="/admin" element={protect(<Admin />)} />
          <Route path="/meetups" element={protect(<Meetups />)} />
          {/* Anything else */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}