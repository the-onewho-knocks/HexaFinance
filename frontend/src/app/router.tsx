import { lazy, Suspense } from 'react'
import { Loader } from '../components/ui/Loader'
import { Routes, Route, Navigate } from 'react-router-dom'
import AccountSection from '../components/layout/AccountSection'
import DashboardLayout from '../components/layout/DashboardLayout'
import ProtectedRoute from './protected-route'
import MarketsPage from '../pages/Markets/MarketsPage'

const LoginPage = lazy(() => import('../pages/Login/LoginPage'))
const SignupPage = lazy(() => import('../pages/Signup/SignupPage'))
const AboutPage = lazy(() => import('../pages/About/AboutPage'))
const DashboardPage = lazy(() => import('../pages/Dashboard/DashboardPage'))
const PortfolioPage = lazy(() => import('../pages/Portfolio/PortfolioPage'))
const TransactionsPage = lazy(() => import('../pages/Transactions/TransactionsPage'))
const MarketPage = lazy(() => import('../pages/Market/MarketPage'))
const NewsPage = lazy(() => import('../pages/News/NewsPage'))
const ResearchPage = lazy(() => import('../pages/Research/ResearchPage'))
const ExpensesPage = lazy(() => import('../pages/Expenses/ExpensesPage'))
const PlannedExpensesPage = lazy(() => import('../pages/PlannedExpenses/PlannedExpensesPage'))
const ProfilePage = lazy(() => import('../pages/Profile/ProfilePage'))
const HistoryPage = lazy(() => import('../pages/History/HistoryPage'))
const AlertsPage = lazy(() => import('../pages/Alerts/AlertsPage'))
const TradePage = lazy(() => import('../pages/Trade/TradePage'))
const NotFoundPage = lazy(() => import('../pages/NotFound/NotFoundPage'))

export default function AppRouter() {
  return (
    <Suspense fallback={<Loader />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route element={<DashboardLayout />}>
          <Route path="/" element={<MarketsPage />} />
          <Route path="/market" element={<MarketPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/trade" element={<TradePage />} />
          <Route path="/research" element={<ResearchPage />} />
          <Route path="/news" element={<NewsPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/portfolio" element={<AccountSection section="portfolio" />}>
              <Route index element={<PortfolioPage />} />
              <Route path="activity" element={<TransactionsPage />} />
            </Route>
            <Route path="/expenses" element={<AccountSection section="expenses" />}>
              <Route index element={<ExpensesPage />} />
              <Route path="planned" element={<PlannedExpensesPage />} />
            </Route>
            <Route path="/transactions" element={<Navigate to="/portfolio/activity" replace />} />
            <Route path="/planned-expenses" element={<Navigate to="/expenses/planned" replace />} />
            <Route path="/networth" element={<Navigate to="/dashboard" replace />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/alerts" element={<AlertsPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
