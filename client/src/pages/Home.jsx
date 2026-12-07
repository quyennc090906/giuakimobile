import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, Truck, ShieldCheck, RotateCcw } from 'lucide-react'
import ProductCard from '../components/ProductCard'
import { toast } from '../components/Toast'
import Loading from '../components/Loading'
import ErrorState from '../components/ErrorState'
import { api, imageFallback } from '../services/api'

const categoryData = [
  { id: 1, name: 'Thời trang', icon: '✳', tone: 'lilac', sub: 'Phong cách mỗi ngày' },
  { id: 5, name: 'Điện tử', icon: '⌁', tone: 'blue', sub: 'Công nghệ tiện ích' },
  { id: 8, name: 'Nhà cửa', icon: '⌂', tone: 'peach', sub: 'Không gian thân quen' },
  { id: 11, name: 'Thể thao', icon: '↗', tone: 'mint', sub: 'Năng lượng mới' }
]

export default function Home() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = () => {
    setLoading(true)
    api
      .get('/products')
      .then((r) => {
        setProducts(r.data)
        setError('')
      })
      .catch((e) =>
        setError(e.response?.data?.error || 'Không thể tải sản phẩm. Hãy chắc chắn backend đang chạy.')
      )
      .finally(() => setLoading(false))
  }

  useEffect(load, [])

  return (
    <main>
      <section className="hero container">
        <div className="hero-copy">
          <span className="eyebrow blue">
            <i /> ƯU ĐÃI HÔM NAY · SWIFTSHOP
          </span>
          <h1>
            Chọn món hay.
            <br />
            <span>Sống chất hơn.</span>
          </h1>
          <p>
            Khám phá những món đồ được tuyển chọn kỹ cho phong cách, không gian và nhịp sống của
            bạn.
          </p>
          <Link className="btn-primary" to="/products">
            Khám phá ngay <ArrowRight size={18} />
          </Link>
          <div className="hero-benefits">
            <span>
              <i>✓</i> Sản phẩm chọn lọc
            </span>
            <span>
              <i>✓</i> Thanh toán khi nhận
            </span>
          </div>
        </div>
        <div className="hero-art">
          <div className="hero-orbit"></div>
          <div className="hero-sticker">
            THE
            <br />
            GOOD
            <br />
            PICKS<span>✳</span>
          </div>
          <img
            src="https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1100&q=90"
            alt="Bộ sưu tập thời trang mùa mới"
            onError={(e) => {
              if (e.currentTarget.src !== imageFallback) e.currentTarget.src = imageFallback
            }}
          />
          <div className="art-caption">
            <b>Vẻ đẹp của những điều giản dị</b>
            <span>DISCOVER YOUR NEW FAVORITE ↗</span>
          </div>
          <div className="art-float">
            CURATED
            <br />
            FOR YOU
          </div>
        </div>
      </section>

      <section className="container campaign-strip" aria-label="Ưu đãi và tiện ích mua sắm">
        <Link to="/products?featured=true" className="campaign-card campaign-featured">
          <span className="campaign-icon">%</span>
          <span><b>Ưu đãi hôm nay</b><small>Sản phẩm nổi bật, chọn lọc mỗi ngày</small></span>
          <ArrowRight size={17} />
        </Link>
        <Link to="/products?is_new=true" className="campaign-card">
          <span className="campaign-icon">✦</span>
          <span><b>Hàng mới lên kệ</b><small>Khám phá những món vừa cập bến</small></span>
          <ArrowRight size={17} />
        </Link>
        <Link to="/orders" className="campaign-card">
          <span className="campaign-icon">✓</span>
          <span><b>Giao hàng miễn phí</b><small>Theo dõi đơn hàng và thanh toán COD</small></span>
          <ArrowRight size={17} />
        </Link>
      </section>

      <div className="service-strip">
        <div className="container service-grid">
          <div>
            <Truck />
            <span>
              <b>Giao hàng tận nơi</b>
              <small>Giao hàng tiêu chuẩn miễn phí</small>
            </span>
          </div>
          <div>
            <ShieldCheck />
            <span>
              <b>Mua sắm an tâm</b>
              <small>Kiểm tra hàng khi nhận</small>
            </span>
          </div>
          <div>
            <RotateCcw />
            <span>
              <b>Đổi trả dễ dàng</b>
              <small>Trong vòng 7 ngày</small>
            </span>
          </div>
        </div>
      </div>

      <section className="section container">
        <div className="section-title">
          <div>
            <span className="eyebrow">DANH MỤC NỔI BẬT</span>
            <h2>Khám phá theo sở thích</h2>
          </div>
          <Link to="/products">
            Tất cả danh mục <ArrowUpRight size={17} />
          </Link>
        </div>
        <div className="category-grid">
          {categoryData.map((c) => (
            <Link className={`category-tile ${c.tone}`} key={c.id} to={`/products?category=${c.id}`}>
              <span className="cat-icon">{c.icon}</span>
              <div>
                <small>{c.sub}</small>
                <h3>{c.name}</h3>
              </div>
              <ArrowUpRight className="cat-arrow" size={18} />
            </Link>
          ))}
        </div>
      </section>

      <section className="section product-section">
        <div className="container">
          <div className="section-title">
            <div>
              <span className="eyebrow">TUYỂN CHỌN CỦA CHÚNG TÔI</span>
              <h2>Sản phẩm nổi bật</h2>
            </div>
            <Link to="/products?featured=true">
              Xem tất cả <ArrowUpRight size={17} />
            </Link>
          </div>
          {loading ? (
            <Loading />
          ) : error ? (
            <ErrorState message={error} onRetry={load} />
          ) : (
            <div className="product-grid">
              {products
                .filter((p) => p.featured)
                .slice(0, 8)
                .map((p, i) => (
                  <ProductCard product={p} index={i} key={p.id} />
                ))}
            </div>
          )}
        </div>
      </section>

      <section className="new-drop container">
        <div className="drop-copy">
          <span className="eyebrow">VỪA CẬP BẾN</span>
          <h2>
            Những món mới
            <br />
            đang được yêu thích.
          </h2>
          <p>Tìm cảm hứng mới cho phong cách và không gian sống của bạn.</p>
          <Link className="btn-outline" to="/products?is_new=true">
            Khám phá hàng mới <ArrowRight size={17} />
          </Link>
        </div>
        <div className="drop-image">
          <img
            src="https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1000&q=85"
            alt="Khám phá bộ sưu tập mới"
            loading="lazy"
            onError={(e) => {
              if (e.currentTarget.src !== imageFallback) e.currentTarget.src = imageFallback
            }}
          />
          <span>
            NEW
            <br />
            SEASON
          </span>
        </div>
      </section>

      {!loading && !error && (
        <section className="section container">
          <div className="section-title">
            <div>
              <span className="eyebrow">MỚI ĐẾN SWIFTSHOP</span>
              <h2>Gợi ý vừa lên kệ</h2>
            </div>
            <Link to="/products?is_new=true">
              Xem tất cả <ArrowUpRight size={17} />
            </Link>
          </div>
          <div className="product-grid">
            {products
              .filter((p) => p.is_new)
              .slice(0, 8)
              .map((p, i) => (
                <ProductCard product={p} index={i} key={p.id} />
              ))}
          </div>
        </section>
      )}

      <section className="newsletter container">
        <div>
          <span className="eyebrow">SWIFTSHOP NOTES</span>
          <h2>
            Một chút cảm hứng,
            <br />
            gửi đến hộp thư của bạn.
          </h2>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            e.currentTarget.reset()
            toast('Cảm ơn bạn đã đăng ký nhận tin!')
          }}
        >
          <label htmlFor="newsletter-email">Email của bạn</label>
          <div>
            <input id="newsletter-email" type="email" placeholder="ban@email.com" required />
            <button aria-label="Đăng ký nhận tin">
              <ArrowRight />
            </button>
          </div>
          <small>Bằng cách đăng ký, bạn đồng ý nhận tin tức mới từ SwiftShop.</small>
        </form>
      </section>
    </main>
  )
}
