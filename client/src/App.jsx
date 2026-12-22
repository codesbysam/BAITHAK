import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet, useParams } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import { useRoomStore } from './store/roomStore';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import PreJoin from './pages/PreJoin';
import Room from './pages/Room';
import ProtectedRoute from './components/ProtectedRoute';

// Keep devices across the preview-to-call transition, then release them on
// any exit, including Back. Resetting the token inside Leave races the live route guard.
function MeetingSession() {
  const { roomId } = useParams();
  useEffect(() => () => useRoomStore.getState().resetRoom(), [roomId]);
  return <Outlet />;
}

export default function App() {
  const { checkAuth } = useAuthStore();

  useEffect(() => {
    // StrictMode remounts effects in development. Rotate the refresh cookie only once.
    let cancelled = false;
    queueMicrotask(() => { if (!cancelled) checkAuth(); });
    return () => { cancelled = true; };
  }, [checkAuth]);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Protected Dashboard */}
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<Dashboard />} />
        </Route>

        {/* Meeting Routes: PreJoin and Live Meeting Room */}
        <Route path="/room/:roomId" element={<MeetingSession />}>
          <Route index element={<PreJoin />} />
          <Route path="live" element={<Room />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
