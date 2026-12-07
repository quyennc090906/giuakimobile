import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import { lazy, Suspense, useEffect } from 'react'
import Header from './components/Header'
import Footer from './components/Footer'
import ToastHost, { toast } from './components/Toast'
import SyncManager from './SyncManager'
import Loading from './components/Loading'
import './styles.css'

const Home = lazy(() => import('./pages/Home'))
const Products = lazy(() => import('./pages/Products'))
const ProductDetail = lazy(() => import('./pages/ProductDetail'))
const Cart = lazy(() => import('./pages/Cart'))
const Checkout = lazy(() => import('./pages/Checkout'))
const Confirmation = lazy(() => import('./pages/Confirmation'))
const Orders = lazy(() => import('./pages/Orders'))
const OrderDetail = lazy(() => import('./pages/OrderDetail'))
const Scan = lazy(() => import('./pages/Scan'))
const Sell = lazy(() => import('./pages/Sell'))
const Profile = lazy(() => import('./pages/Profile'))
const Login = lazy(() => import('./pages/Login'))
const Register = lazy(() => import('./pages/Register'))
const Shop = lazy(() => import('./pages/Shop'))
const SellerDashboard = lazy(() => import('./pages/SellerDashboard'))
const NotFound = lazy(() => import('./pages/NotFound'))

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

function Shell() {
  useEffect(() => {
    const onUnauthorized = () => toast('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.', 'error')
    window.addEventListener('swiftshop:unauthorized', onUnauthorized)
    return () => window.removeEventListener('swiftshop:unauthorized', onUnauthorized)
  }, [])

  return (
    <>
      <ScrollToTop />
      <SyncManager />
      <Header />
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/products" element={<Products />} />
          <Route path="/products/:id" element={<ProductDetail />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/confirmation" element={<Confirmation />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/orders/:id" element={<OrderDetail />} />
          <Route path="/scan" element={<Scan />} />
          <Route path="/sell" element={<Sell />} />
          <Route path="/account" element={<Profile />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/shop/:slug" element={<Shop />} />
          <Route path="/seller" element={<SellerDashboard />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      <Footer />
      <ToastHost />
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Shell />
    </BrowserRouter>
  )
}
