import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Toaster } from 'sonner';
import { HomePage } from './pages/HomePage';
import { PencatatanPage } from './pages/PencatatanPage';
import { GudangPage } from './pages/GudangPage';
import { KasirOnsitePage } from './pages/KasirOnsitePage';
import { KasirDeliveryPage } from './pages/KasirDeliveryPage';
import { KurirPage } from './pages/KurirPage';
import { ApotekerPage } from './pages/ApotekerPage';
import { PembelianPage } from './pages/PembelianPage';
import { HutangPage } from './pages/HutangPage';
import { AdminUangPage } from './pages/AdminUangPage';
import { DisplayPage } from './pages/DisplayPage';

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <Toaster
          position="top-center"
          toastOptions={{
            style: {
              fontFamily: '"Atkinson Hyperlegible Next", sans-serif',
              fontSize: '18px',
              fontWeight: 700,
              color: '#0B1F2A',
              backgroundColor: '#FFFFFF',
              border: '3px solid #0B1F2A',
              borderRadius: '6px',
              boxShadow: '4px 4px 0 #0B1F2A',
            },
          }}
        />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/pencatatan" element={<PencatatanPage />} />
          <Route path="/gudang" element={<GudangPage />} />
          <Route path="/kasir-onsite" element={<KasirOnsitePage />} />
          <Route path="/kasir-delivery" element={<KasirDeliveryPage />} />
          <Route path="/kurir" element={<KurirPage />} />
          <Route path="/apoteker" element={<ApotekerPage />} />
          <Route path="/pembelian" element={<PembelianPage />} />
          <Route path="/hutang" element={<HutangPage />} />
          <Route path="/admin-uang" element={<AdminUangPage />} />
          <Route path="/display" element={<DisplayPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </MotionConfig>
  );
}
