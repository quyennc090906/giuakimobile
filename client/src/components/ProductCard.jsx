import { Link } from 'react-router-dom'
import { Heart, ArrowUpRight, Star } from 'lucide-react'
import { money, imageFallback } from '../services/api'
import { useFavoritesStore } from '../stores/favorites'
import { toast } from './Toast'

export default function ProductCard({ product, index = 0 }) {
  const favorite = useFavoritesStore((s) => s.ids.includes(Number(product.id)))
  const toggleFavorite = useFavoritesStore((s) => s.toggle)

  const handleFavorite = (e) => {
    e.preventDefault()
    e.stopPropagation()
    toggleFavorite(product.id)
    toast(favorite ? `Đã bỏ "${product.name}" khỏi yêu thích.` : `Đã lưu "${product.name}" vào yêu thích.`)
  }

  return (
    <article className="product-card" style={{ '--card-index': index }}>
      <Link className="product-image" to={`/products/${product.id}`}>
        <img
          src={product.image}
          alt={product.name}
          loading="lazy"
          onError={(e) => {
            if (e.currentTarget.src !== imageFallback) e.currentTarget.src = imageFallback
          }}
        />
        <span className="image-tag">
          {product.is_new ? 'MỚI' : product.featured ? 'NỔI BẬT' : 'SWIFTSHOP SELECT'}
        </span>
        <button
          type="button"
          className={`favorite ${favorite ? 'active' : ''}`}
          aria-label={favorite ? 'Bỏ yêu thích' : 'Yêu thích'}
          onClick={handleFavorite}
        >
          <Heart size={17} fill={favorite ? 'currentColor' : 'none'} />
        </button>
      </Link>
      <div className="product-info">
        <span className="product-category">{product.category_name || 'Sản phẩm'}</span>
        <Link to={`/products/${product.id}`}>
          <h3>{product.name}</h3>
        </Link>
        <div className="product-rating">
          <Star size={13} fill="currentColor" /> <span>4.8</span>
          <i>({24 + Number(product.id) * 3}) đánh giá</i>
        </div>
        <div className="product-bottom">
          <strong>{money(product.price)}</strong>
          <Link
            className="add-round"
            title="Xem chi tiết và chọn biến thể"
            aria-label="Xem sản phẩm"
            to={`/products/${product.id}`}
          >
            <ArrowUpRight size={19} />
          </Link>
        </div>
      </div>
    </article>
  )
}
