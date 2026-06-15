import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import EventDetail from './pages/EventDetail';
import Login from './pages/Login';
import Register from './pages/Register';
import ValueBets from './pages/ValueBets';
import Fijas from './pages/Fijas';
import MyBets from './pages/MyBets';
import Bankroll from './pages/Bankroll';
import ProtectedRoute from './components/ProtectedRoute';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="fijas" element={<Fijas />} />
          <Route path="picks" element={<ValueBets />} />
          <Route path="mis-apuestas" element={<ProtectedRoute><MyBets /></ProtectedRoute>} />
          <Route path="banca" element={<ProtectedRoute><Bankroll /></ProtectedRoute>} />
          <Route path="events/:id" element={<EventDetail />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
