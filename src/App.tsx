import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom'
import { AppLayout } from './components/layout'
import {
  Dashboard,
  WebsiteAnalyzer,
  Features,
  TestScenarios,
  TestCases,
  TestExecution,
  BugReports,
  Reports,
  Settings,
} from './pages'

const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true,          element: <Dashboard /> },
      { path: 'analyzer',    element: <WebsiteAnalyzer /> },
      { path: 'features',    element: <Features /> },
      { path: 'scenarios',   element: <TestScenarios /> },
      { path: 'test-cases',  element: <TestCases /> },
      { path: 'execution',   element: <TestExecution /> },
      { path: 'bugs',        element: <BugReports /> },
      { path: 'reports',     element: <Reports /> },
      { path: 'settings',    element: <Settings /> },
      // Catch-all → redirect to dashboard
      { path: '*',           element: <Navigate to="/" replace /> },
    ],
  },
])

export function App() {
  return <RouterProvider router={router} />
}
