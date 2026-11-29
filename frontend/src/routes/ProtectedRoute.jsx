import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AccessDeniedCard from '../components/AccessDeniedCard';

export default function ProtectedRoute({ children, permission, anyPermission }) {
  const { user, loading, hasPermission, hasAnyPermission } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-secondary">
        Verifying authenticated session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (permission && !hasPermission(permission)) {
    return <AccessDeniedCard requiredPermission={permission} currentRole={user.role} />;
  }

  if (anyPermission && !hasAnyPermission(...anyPermission)) {
    return <AccessDeniedCard requiredPermission={anyPermission.join(' | ')} currentRole={user.role} />;
  }

  return children;
}
