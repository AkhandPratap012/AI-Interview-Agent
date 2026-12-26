import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import History from "./pages/History";
import HistoryDetail from "./pages/HistoryDetail";
import InterviewReport from "./pages/InterviewReport";
import InterviewRoom from "./pages/InterviewRoom";
import InterviewSetup from "./pages/InterviewSetup";
import PracticeChat from "./pages/PracticeChat";
import PracticeReport from "./pages/PracticeReport";
import PracticeSetup from "./pages/PracticeSetup";
import Progress from "./pages/Progress";
import QuestionDetail from "./pages/QuestionDetail";
import Search from "./pages/Search";
import Settings from "./pages/Settings";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/interview" element={<InterviewSetup />} />
        <Route path="/interview/:id" element={<InterviewRoom />} />
        <Route path="/interview/:id/report" element={<InterviewReport />} />
        <Route path="/practice" element={<PracticeSetup />} />
        <Route path="/practice/:id" element={<PracticeChat />} />
        <Route path="/practice/:id/report" element={<PracticeReport />} />
        <Route path="/history" element={<History />} />
        <Route path="/history/:id" element={<HistoryDetail />} />
        <Route path="/search" element={<Search />} />
        <Route path="/questions/:sessionId/:turnIndex" element={<QuestionDetail />} />
        <Route path="/progress" element={<Progress />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
