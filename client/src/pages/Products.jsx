import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ChevronRight, SlidersHorizontal, X, Search } from 'lucide-react'
import ProductCard from '../components/ProductCard'
import Loading from '../components/Loading'
import ErrorState from '../components/ErrorState'
import { api, getError } from '../services/api'
import { useFavoritesStore } from '../stores/favorites'

const groups = ['Thời trang', 'Điện tử', 'Nhà cửa', 'Thể thao']

export default function Products() {
  const [params, setParams] = useSearchParams()
  const queryParam = params.get('q') || ''
  const category = params.get('category') || ''
  const featured = params.get('featured') === 'true'
  const newOnly = params.get('is_new') === 'true'
  const favoritesOnly = params.get('favorites') === 'true'
  const sort = params.get('sort') || ''

  const [query, setQuery] = useState(queryParam)
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [mobileFilter, setMobileFilter] = useState(false)
  const favoriteIds = useFavoritesStore((s) => s.ids)

  useEffect(() => {
    setQuery(queryParam)
  }, [queryParam])

  useEffect(() => {
    if (query === queryParam) return
    const timer = setTimeout(() => {
      const next = new URLSearchParams(params)
      const trimmed = query.trim()
      if (trimmed) next.set('q', trimmed)
      else next.delete('q')
      setParams(next, { replace: true })
    }, 400)
    return () => clearTimeout(timer)
  }, [query, queryParam, params, setParams])

  useEffect(() => {
    api.get('/categories').then((r) => setCategories(r.data)).catch(() => {})
  }, [])

  const fetchProducts = useCallback(() => {
    const reqParams = {}
    if (queryParam) reqParams.q = queryParam
    if (category) reqParams.category = category
    if (featured) reqParams.featured = 'true'
    if (newOnly) reqParams.is_new = 'true'
    if (sort) reqParams.sort = sort

    setLoading(true)
    api
      .get('/products', { params: reqParams })
      .then((r) => {
        setProducts(r.data)
        setError('')
      })
      .catch((e) => setError(getError(e)))
      .finally(() => setLoading(false))
  }, [queryParam, category, featured, newOnly, sort])

  useEffect(() => {
    fetchProducts()
  }, [fetchProducts])

  const updateParam = (key, value) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
    setMobileFilter(false)
  }

  const toggleFlag = (key, current) => {
    updateParam(key, current ? '' : 'true')
  }

  const clear = () => {
    setQuery('')
    setParams({}, { replace: true })
    setMobileFilter(false)
  }

  const displayedProducts = useMemo(() => {
    if (!favoritesOnly) return products
    return products.filter((p) => favoriteIds.includes(Number(p.id)))
  }, [products, favoritesOnly, favoriteIds])

  const activeCategoryName = useMemo(() => {
    if (!category) return ''
    return categories.find((c) => String(c.id) === category)?.name || ''
  }, [categories, category])

  const hasFilters = Boolean(queryParam || category || featured || newOnly || favoritesOnly || sort)

  return (
    <main className="container page-shell">
      <div className="breadcrumbs">
        <Link to="/">Trang chủ</Link>
        <ChevronRight size={14} />
        <span>{favoritesOnly ? 'Yêu thích' : activeCategoryName || 'Mua sắm'}</span>
      </div>
      <div className="listing-heading">
        <div>
          <span className="eyebrow">TÌM MÓN BẠN YÊU THÍCH</span>
          <h1>
            {favoritesOnly
              ? 'Sản phẩm yêu thích'
              : activeCategoryName
                ? activeCategoryName
                : featured
                  ? 'Sản phẩm nổi bật'
                  : newOnly
                    ? 'Hàng mới lên kệ'
                    : 'Khám phá sản phẩm'}
          </h1>
          <p>Những lựa chọn hay, cho từng góc nhỏ trong cuộc sống.</p>
        </div>
        <button className="filter-mobile" onClick={() => setMobileFilter(true)}>
          <SlidersHorizontal size={16} /> Bộ lọc
        </button>
      </div>

      <div className="listing-layout">
        <aside className={`filter-panel ${mobileFilter ? 'show' : ''}`}>
          <div className="filter-top">
            <b>Danh mục</b>
            <button onClick={() => setMobileFilter(false)} aria-label="Đóng bộ lọc">
              <X />
            </button>
          </div>
          <button
            className={`filter-item ${!category ? 'selected' : ''}`}
            onClick={() => updateParam('category', '')}
          >
            Tất cả sản phẩm
          </button>
          {groups.map((parent) => {
            const p = categories.find((c) => c.name === parent)
            const kids = categories.filter((c) => c.parent_id === p?.id)
            return (
              <div className="filter-group" key={parent}>
                <button
                  className={`filter-item ${category === String(p?.id) ? 'selected' : ''}`}
                  onClick={() => updateParam('category', String(p?.id || ''))}
                >
                  <span>{parent}</span>
                  <ChevronRight size={14} />
                </button>
                {kids.map((k) => (
                  <button
                    className={`filter-child ${category === String(k.id) ? 'selected' : ''}`}
                    key={k.id}
                    onClick={() => updateParam('category', String(k.id))}
                  >
                    {k.name}
                  </button>
                ))}
              </div>
            )
          })}
          <div className="filter-divider" />
          <div className="filter-flags">
            <button
              className={`filter-item ${featured ? 'selected' : ''}`}
              onClick={() => toggleFlag('featured', featured)}
            >
              <span>Chỉ xem nổi bật</span>
            </button>
            <button
              className={`filter-item ${newOnly ? 'selected' : ''}`}
              onClick={() => toggleFlag('is_new', newOnly)}
            >
              <span>Chỉ xem hàng mới</span>
            </button>
            <button
              className={`filter-item ${favoritesOnly ? 'selected' : ''}`}
              onClick={() => toggleFlag('favorites', favoritesOnly)}
            >
              <span>Đã yêu thích ({favoriteIds.length})</span>
            </button>
          </div>
          <div className="filter-hint">Danh mục cha bao gồm sản phẩm trong danh mục con.</div>
          {hasFilters && (
            <button className="clear-filter" onClick={clear}>
              Xóa bộ lọc
            </button>
          )}
        </aside>
        {mobileFilter && (
          <button
            className="filter-backdrop"
            aria-label="Đóng bộ lọc"
            onClick={() => setMobileFilter(false)}
          />
        )}

        <div className="results">
          <div className="results-tools">
            <label className="listing-search">
              <Search size={17} />
              <input
                placeholder="Tìm theo tên, mô tả hoặc mã vạch..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('')
                    updateParam('q', '')
                  }}
                  aria-label="Xóa tìm kiếm"
                >
                  <X size={15} />
                </button>
              )}
            </label>
            <div className="results-right">
              <select
                className="sort-select"
                aria-label="Sắp xếp sản phẩm"
                value={sort}
                onChange={(e) => updateParam('sort', e.target.value)}
              >
                <option value="">Mặc định</option>
                <option value="featured">Nổi bật nhất</option>
                <option value="newest">Mới nhất</option>
                <option value="price_asc">Giá: Thấp đến cao</option>
                <option value="price_desc">Giá: Cao đến thấp</option>
              </select>
              <span>{loading ? 'Đang tìm...' : `${displayedProducts.length} sản phẩm`}</span>
            </div>
          </div>

          {loading ? (
            <Loading label="Đang tìm sản phẩm..." />
          ) : error ? (
            <ErrorState message={error} onRetry={fetchProducts} />
          ) : displayedProducts.length ? (
            <div className="product-grid">
              {displayedProducts.map((p, i) => (
                <ProductCard key={p.id} product={p} index={i} />
              ))}
            </div>
          ) : (
            <div className="empty-results">
              <div>⌕</div>
              <h3>{favoritesOnly ? 'Chưa có sản phẩm yêu thích' : 'Chưa tìm thấy sản phẩm'}</h3>
              <p>
                {favoritesOnly
                  ? 'Hãy nhấn biểu tượng trái tim trên sản phẩm để lưu vào danh sách.'
                  : 'Hãy thử từ khóa khác hoặc bỏ bớt bộ lọc danh mục.'}
              </p>
              <button className="btn-primary" onClick={clear}>
                Xem tất cả sản phẩm
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
