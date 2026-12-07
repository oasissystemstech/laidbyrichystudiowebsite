import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PublicWebsite } from './pages/PublicWebsite';
import { AdminDashboard } from './pages/AdminDashboard';

function ProtectedPreview() {
  const { token, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <p className="text-sm text-[#29292E]/65">Loading preview...</p>
      </div>
    );
  }
  if (!token) {
    return <Navigate to="/admin" replace />;
  }
  return <PublicWebsite view="home" previewMode />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<PublicWebsite view="home" />} />
          <Route path="/about" element={<PublicWebsite view="about" />} />
          <Route path="/services" element={<PublicWebsite view="services" />} />
          <Route path="/services/:slug" element={<PublicWebsite view="service-detail" />} />
          <Route path="/training" element={<PublicWebsite view="training" />} />
          <Route path="/gallery" element={<PublicWebsite view="gallery" />} />
          <Route path="/videos" element={<PublicWebsite view="videos" />} />
          <Route path="/contact" element={<PublicWebsite view="contact" />} />
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/preview" element={<ProtectedPreview />} />
          <Route path="*" element={<PublicWebsite view="not-found" />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
