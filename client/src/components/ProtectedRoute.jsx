import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';

export default function ProtectedRoute() {
  const { user, isLoading } = useAuthStore();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center text-ink">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-berry-soft border-t-transparent rounded-full animate-spin" />
          <p className="text-subtle text-sm">Authenticating...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
