import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';

import Navbar          from './components/Navbar';
import Footer          from './components/Footer';
import ProtectedRoute  from './components/ProtectedRoute';
import { AdminRoute }  from './components/ProtectedRoute';
import CursorGlow      from './components/CursorGlow';
import PageTransition  from './components/PageTransition';
import ErrorBoundary   from './components/ErrorBoundary';
import ChatWidget      from './components/ChatWidget';
import ScrollToTop     from './components/ScrollToTop';

import Home          from './pages/Home';
import Shop          from './pages/Shop';
import ProductDetail from './pages/ProductDetail';
import Cart          from './pages/Cart';
import Checkout      from './pages/Checkout';
import Login         from './pages/Login';
import Signup        from './pages/Signup';
import Account       from './pages/Account';
import Wishlist      from './pages/Wishlist';
import OrderTracking from './pages/OrderTracking';
import AdminPanel    from './pages/AdminPanel';
import About         from './pages/About';
import ShippingReturns from './pages/ShippingReturns';
import FAQ           from './pages/FAQ';
import SizeGuide     from './pages/SizeGuide';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword  from './pages/ResetPassword';
import TrackOrder    from './pages/TrackOrder';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

// Pages that use their own full-screen layout (no navbar/footer)
const NO_CHROME = ['/login', '/signup', '/forgot-password'];

function Layout() {
  const { pathname } = useLocation();
  const hideChrome   = NO_CHROME.includes(pathname) || pathname.startsWith('/reset-password');

  return (
    <>
      {!hideChrome && <Navbar />}
      <PageTransition>
        <main>
          <Routes>
            {/* Public */}
            <Route path="/"              element={<Home />} />
            <Route path="/shop"          element={<Shop />} />
            <Route path="/product/:slug" element={<ProductDetail />} />
            <Route path="/cart"          element={<Cart />} />
            <Route path="/about"         element={<About />} />
            <Route path="/login"         element={<Login />} />
            <Route path="/signup"        element={<Signup />} />
            <Route path="/forgot-password"           element={<ForgotPassword />} />
            <Route path="/reset-password/:token"     element={<ResetPassword />} />
            <Route path="/shipping-returns" element={<ShippingReturns />} />
            <Route path="/faq"           element={<FAQ />} />
            <Route path="/size-guide"    element={<SizeGuide />} />
            <Route path="/track-order"   element={<TrackOrder />} />

            {/* Authenticated users */}
            <Route element={<ProtectedRoute />}>
              <Route path="/checkout"                element={<Checkout />} />
              <Route path="/account"                 element={<Account />} />
              <Route path="/wishlist"                element={<Wishlist />} />
              <Route path="/orders/:id/tracking"     element={<OrderTracking />} />
            </Route>

            {/* Admin only */}
            <Route element={<AdminRoute />}>
              <Route path="/admin" element={<AdminPanel />} />
            </Route>

            {/* 404 */}
            <Route path="*" element={
              <div className="min-h-screen flex items-center justify-center bg-cream pt-20">
                <div className="text-center" style={{ animation: 'fadeUp 0.6s ease both' }}>
                  <p className="font-display text-9xl font-light text-stone-200 mb-4">404</p>
                  <p className="font-serif text-2xl text-obsidian mb-8">Page not found</p>
                  <a href="/" className="btn-dark">Go Home</a>
                </div>
              </div>
            } />
          </Routes>
        </main>
      </PageTransition>
      {!hideChrome && <Footer />}
      {!hideChrome && <ChatWidget />}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <ScrollToTop />
          <CursorGlow />
          <Layout />
        </BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3000,
            style: {
              fontFamily: 'Inter, sans-serif',
              fontSize: '13px',
              borderRadius: '0',
            },
          }}
        />
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
