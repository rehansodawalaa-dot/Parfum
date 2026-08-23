import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ShoppingBag, ZoomIn, Minus, Plus } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import useCartStore from '../store/cartStore';
import ProductCard from '../components/ProductCard';
import ReviewSection from '../components/ReviewSection';
import WishlistButton from '../components/WishlistButton';
import Reveal from '../components/Reveal';
import useSlideIn from '../hooks/useSlideIn';
import api from '../lib/api';
import { formatPrice, discountPercent } from '../utils/format';

function AnimatedCard({ product, delay }) {
  const [ref, style] = useSlideIn(delay);
  return (
    <div ref={ref} style={style}>
      <ProductCard product={product} />
    </div>
  );
}

/* ── Image Gallery ────────────────────────────────────────────────────────── */
function Gallery({ images, name }) {
  const [active, setActive] = useState(0);
  const [zoomed, setZoomed] = useState(false);

  return (
    <div className="flex flex-col-reverse md:flex-row gap-4">
      {/* Thumbnails */}
      <div className="flex md:flex-col gap-2 overflow-x-auto md:overflow-visible">
        {images.map((img, i) => (
          <button
            key={i}
            onClick={() => setActive(i)}
            className={`flex-shrink-0 w-16 h-16 md:w-20 md:h-20 overflow-hidden border-2 transition-colors ${
              i === active ? 'border-[#1A6B4A]' : 'border-transparent'
            }`}
          >
            <img src={img} alt={`${name} view ${i + 1}`} className="w-full h-full object-cover" />
          </button>
        ))}
      </div>

      {/* Main image */}
      <div
        className="relative flex-1 aspect-square bg-stone-50 overflow-hidden cursor-zoom-in group"
        onClick={() => setZoomed(true)}
      >
        <img
          src={images[active]}
          alt={name}
          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
        />
        <div className="absolute top-4 right-4 bg-white/80 p-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <ZoomIn size={16} className="text-obsidian" />
        </div>
      </div>

      {/* Lightbox */}
      {zoomed && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setZoomed(false)}
        >
          <img src={images[active]} alt={name} className="max-w-full max-h-full object-contain" />
          <button
            className="absolute top-4 right-4 w-11 h-11 flex items-center justify-center text-white/70 hover:text-white bg-black/40 rounded-full"
            onClick={() => setZoomed(false)}
            aria-label="Close zoom"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}

/* ── Fragrance Notes ──────────────────────────────────────────────────────── */
function FragranceNotes({ notes }) {
  const tiers = [
    { label: 'Top Notes',    key: 'top',    desc: 'First impression, 0–30 min', color: 'bg-amber-50 border-amber-200' },
    { label: 'Heart Notes',  key: 'middle', desc: 'The soul, 30 min–4 hrs',     color: 'bg-rose-50 border-rose-200' },
    { label: 'Base Notes',   key: 'base',   desc: 'The lasting memory, 4+ hrs', color: 'bg-stone-50 border-stone-200' },
  ];
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      {tiers.map((t) => (
        <div key={t.key} className={`border p-4 ${t.color}`}>
          <p className="text-[10px] font-sans font-medium tracking-[0.2em] uppercase text-stone-500 mb-1">
            {t.label}
          </p>
          <p className="text-[10px] text-stone-400 mb-3 font-sans">{t.desc}</p>
          <ul className="space-y-1">
            {notes[t.key].map((n) => (
              <li key={n} className="text-xs font-sans text-obsidian">{n}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/* ── Page ─────────────────────────────────────────────────────────────────── */
export default function ProductDetail() {
  const { slug }    = useParams();
  const navigate    = useNavigate();
  const addItem     = useCartStore((s) => s.addItem);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['product', slug],
    queryFn: () => api.get(`/products/${slug}`).then((r) => r.data.product),
    retry: false,
  });

  const product = data;

  // Must be called unconditionally — hooks cannot come after early returns
  const { data: relatedData } = useQuery({
    queryKey: ['products-related', product?.category, product?._id],
    queryFn: () =>
      api.get(`/products?category=${product.category}&limit=5`).then((r) =>
        r.data.products.filter((p) => p._id !== product._id).slice(0, 4)
      ),
    enabled: !!product, // only runs once product is loaded
  });
  const related = relatedData || [];

  const availableSizes = product?.sizePricing?.length
    ? product.sizePricing
    : product?.sizes?.map((s) => ({ size: s, price: product.price, originalPrice: product.originalPrice })) || [];

  const [selectedSize, setSelectedSize] = useState(
    availableSizes[availableSizes.length - 1]?.size || '100ml'
  );
  const [qty, setQty]         = useState(1);
  const [activeTab, setActiveTab] = useState('description');

  useEffect(() => {
    if (availableSizes.length && !availableSizes.some((s) => s.size === selectedSize)) {
      setSelectedSize(availableSizes[availableSizes.length - 1]?.size || availableSizes[0]?.size || '100ml');
    }
  }, [availableSizes, selectedSize]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-cream pt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 animate-pulse">
            <div className="aspect-square bg-stone-100" />
            <div className="space-y-4">
              <div className="h-4 bg-stone-100 rounded w-1/4" />
              <div className="h-8 bg-stone-100 rounded w-3/4" />
              <div className="h-6 bg-stone-100 rounded w-1/3" />
              <div className="h-20 bg-stone-100 rounded w-full" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="min-h-screen flex items-center justify-center pt-20">
        <div className="text-center">
          <p className="font-serif text-2xl text-stone-300 mb-4">Product not found</p>
          <Link to="/shop" className="btn-dark">Back to Shop</Link>
        </div>
      </div>
    );
  }

  const discount = discountPercent(product.originalPrice, product.price);

  // Get pricing for currently selected size
  const selectedSizePricing = availableSizes.find((sp) => sp.size === selectedSize) || availableSizes[0] || { price: product.price, originalPrice: product.originalPrice };
  const displayPrice    = selectedSizePricing.price;
  const displayOriginal = selectedSizePricing.originalPrice;
  const displayDiscount = discountPercent(displayOriginal, displayPrice);

  const handleAddToCart = () => {
    // Pass the product with the price overridden to the selected size's price
    const productWithPrice = { ...product, price: displayPrice, originalPrice: displayOriginal };
    addItem(productWithPrice, selectedSize, qty);
    toast.success(`${product.name} (${selectedSize}) added to cart`, {
      style: { background: '#0a0a0a', color: '#faf8f4', border: '1px solid #d4a843' },
    });
  };

  const handleBuyNow = () => {
    handleAddToCart();
    navigate('/cart');
  };

  return (
    <div className="min-h-screen bg-cream pt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-xs font-sans text-stone-400 mb-8">
          <Link to="/" className="hover:text-[#C8991E] transition-colors">Home</Link>
          <span>/</span>
          <Link to="/shop" className="hover:text-[#C8991E] transition-colors">Shop</Link>
          <span>/</span>
          <span className="text-obsidian">{product.name}</span>
        </nav>

        {/* Main grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 mb-16">
          {/* Gallery */}
          <Reveal direction="right">
            <Gallery images={product.images} name={product.name} />
          </Reveal>

          {/* Info */}
          <Reveal direction="left" delay={80}>
            <p className="text-[10px] font-sans font-medium tracking-[0.25em] uppercase text-stone-400 mb-2">
              {product.brand}
            </p>
            <h1 className="font-serif text-3xl md:text-4xl font-medium text-obsidian mb-3">
              {product.name}
            </h1>

            <div className="mb-5" />
            <div className="flex items-baseline gap-3 mb-6">
              <span className="font-sans text-2xl font-semibold text-obsidian">
                {formatPrice(displayPrice)}
              </span>
              {displayDiscount > 0 && (
                <>
                  <span className="font-sans text-base text-stone-400 line-through">
                    {formatPrice(displayOriginal)}
                  </span>
                  <span className="bg-[#1A6B4A]/10 text-[#1A6B4A] text-xs font-bold px-2 py-0.5 font-sans">
                    {displayDiscount}% OFF
                  </span>
                </>
              )}
            </div>

            {/* Size selector */}
            <div className="mb-6">
              <p className="label-luxury mb-2">Size</p>
              <div className="flex gap-2">
                {availableSizes.map((sp) => (
                  <button
                    key={sp.size}
                    onClick={() => setSelectedSize(sp.size)}
                    className={`min-w-[72px] h-11 px-4 text-xs font-sans font-medium border transition-colors flex flex-col items-center justify-center gap-0.5 ${
                      selectedSize === sp.size
                        ? 'text-cream border-[#1A6B4A]'
                        : 'border-stone-200 text-stone-600 hover:border-obsidian'
                    }`}
                    style={selectedSize === sp.size ? {background:'linear-gradient(135deg,#1A6B4A,#0D1F17)'} : {}}
                  >
                    <span>{sp.size}</span>
                    <span className={`text-[10px] ${selectedSize === sp.size ? 'text-cream/70' : 'text-stone-400'}`}>
                      {formatPrice(sp.price)}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Quantity */}
            <div className="mb-8">
              <p className="label-luxury mb-2">Quantity</p>
              <div className="flex items-center gap-0 border border-stone-200 w-fit">
                <button
                  onClick={() => setQty(Math.max(1, qty - 1))}
                  className="w-11 h-11 flex items-center justify-center hover:bg-stone-50 transition-colors"
                  aria-label="Decrease quantity"
                >
                  <Minus size={14} />
                </button>
                <span className="w-12 text-center font-sans text-sm font-medium">{qty}</span>
                <button
                  onClick={() => setQty(qty + 1)}
                  className="w-11 h-11 flex items-center justify-center hover:bg-stone-50 transition-colors"
                  aria-label="Increase quantity"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            {/* CTAs */}
            <div className="flex flex-col sm:flex-row gap-3 mb-4">
              <button onClick={handleAddToCart} className="flex-1 add-to-bag-btn">
                <ShoppingBag size={16} />
                Add to Bag
              </button>
              <button onClick={handleBuyNow} className="btn-dark flex-1">
                Buy Now
              </button>
              <WishlistButton
                product={product}
                className="w-12 h-12 border border-stone-200 hover:border-red-300 flex-shrink-0"
                size={18}
              />
            </div>

            {/* Trust */}
            <div className="border-t border-stone-100 pt-5 space-y-2">
              {['Free shipping on orders above ₹3,000', '15-day easy returns'].map((t) => (
                <p key={t} className="text-xs font-sans text-stone-500 flex items-center gap-2">
                  <span style={{color:'#1A6B4A'}}>✓</span> {t}
                </p>
              ))}
            </div>
          </Reveal>
        </div>

        {/* Tabs */}
        <div className="mb-16">
          <div className="flex border-b border-stone-200 mb-8">
            {[
              { id: 'description', label: 'Description' },
              { id: 'notes',       label: 'Fragrance Notes' },
              { id: 'brand',       label: 'Brand Story' },
              { id: 'reviews',     label: 'Reviews' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-3 min-h-[44px] text-xs font-sans font-medium tracking-widest uppercase border-b-2 -mb-px transition-colors ${
                  activeTab === tab.id
                    ? 'border-[#1A6B4A] text-[#0A0F0D]'
                    : 'border-transparent text-stone-400 hover:text-obsidian'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="max-w-3xl">
            {activeTab === 'description' && (
              <p className="font-sans text-base text-stone-600 leading-relaxed">{product.description}</p>
            )}
            {activeTab === 'notes' && <FragranceNotes notes={product.notes} />}
            {activeTab === 'brand' && (
              <p className="font-sans text-base text-stone-600 leading-relaxed">{product.brandStory}</p>
            )}
            {activeTab === 'reviews' && (
              <ReviewSection product={product} />
            )}
          </div>
        </div>

        {/* Related */}
        {related.length > 0 && (
          <div>
            <Reveal direction="up" className="flex items-end justify-between mb-8">
              <div>
                <p className="section-tag mb-2">You May Also Like</p>
                <h2 className="font-serif text-2xl font-medium text-obsidian">Related Fragrances</h2>
              </div>
            </Reveal>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
              {related.map((p, i) => (
                <AnimatedCard key={p._id || p.id} product={p} delay={i * 80} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
