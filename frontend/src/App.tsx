import { Routes, Route, Navigate } from 'react-router-dom'
import { ProjectProvider } from './hooks/useProject'
import Layout from './components/Layout'
import DashboardPage from './pages/DashboardPage'
import IdeasPage from './pages/IdeasPage'
import ExperimentsPage from './pages/ExperimentsPage'
import TimelinePage from './pages/TimelinePage'
import LiteraturePage from './pages/LiteraturePage'
import ManuscriptPage from './pages/ManuscriptPage'

export default function App() {
  return (
    <ProjectProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/ideas" element={<IdeasPage />} />
          <Route path="/experiments" element={<ExperimentsPage />} />
          <Route path="/timeline" element={<TimelinePage />} />
          <Route path="/literature" element={<LiteraturePage />} />
          <Route path="/manuscript" element={<ManuscriptPage />} />
        </Route>
      </Routes>
    </ProjectProvider>
  )
}
