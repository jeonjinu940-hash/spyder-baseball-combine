import { useState } from 'react';
import shop from '../data/shop.json';
import PageBanner from '../components/PageBanner.jsx';
import { trackShopClick } from '../lib/analytics.js';

// SHOP: 품목(카테고리)별 상품 카드 — 누르면 해당 온라인몰 상품 페이지로 새 탭 이동 (사이트 안에서 결제하지 않음)
// 상품 추가·수정: src/data/shop.json + public/shop/ 이미지
const validUrl = (u) => /^https:\/\//.test(u ?? '');
const won = (n) => (typeof n === 'number' ? `${n.toLocaleString('ko-KR')}원` : null);

function ProductImage({ p }) {
  const [failed, setFailed] = useState(false);
  if (failed || !p.image) {
    return (
      <div className="shop-img shop-img-empty" aria-hidden="true">
        <img src="/logos/spyder-logo-white.png" alt="" width="88" height="16" />
      </div>
    );
  }
  return (
    <div className={`shop-img${p.fit === 'contain' ? ' contain' : ''}`}>
      <img src={p.image} alt={`${p.name} ${p.color ?? ''}`.trim()} loading="lazy" onError={() => setFailed(true)} />
    </div>
  );
}

function ProductCard({ p, category }) {
  const body = (
    <>
      <ProductImage p={p} />
      <div className="shop-body">
        <span className="shop-cat">{category?.en}</span>
        <h3 className="shop-name">{p.name}</h3>
        {p.color && <span className="shop-color">{p.color}</span>}
        <div className="shop-foot">
          {won(p.price) && <b className="shop-price num">{won(p.price)}</b>}
          {validUrl(p.url) && (
            <span className="shop-go">
              구매하러 가기 <span aria-hidden="true">↗</span>
            </span>
          )}
        </div>
        <span className="shop-store">{p.store}</span>
      </div>
    </>
  );
  // 링크가 없거나 잘못되면 구매 버튼 없이 표시 (PRD 3.3)
  if (!validUrl(p.url)) return <div className="shop-card glass">{body}</div>;
  return (
    <a
      className="shop-card glass"
      href={p.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => trackShopClick(p, category?.id)}
      onAuxClick={(e) => e.button === 1 && trackShopClick(p, category?.id)}
      aria-label={`${p.name} ${p.color ?? ''} — ${p.store}에서 보기 (새 창)`}
    >
      {body}
    </a>
  );
}

export default function Shop() {
  const products = shop.products.filter((p) => p.visible !== false);
  const sections = shop.categories
    .map((c) => ({ ...c, items: products.filter((p) => p.category === c.id) }))
    .filter((c) => c.items.length);

  return (
    <>
      <PageBanner title="SHOP" short="SPYDER BASEBALL COLLECTION">SPYDER BASEBALL COLLECTION | 상품을 누르면 온라인몰 상품 페이지로 이동합니다.</PageBanner>

      <section className="container shop">
        {sections.map((c) => (
          <div key={c.id} className="shop-section">
            <h2 className="shop-section-title">
              {c.name}
              <span className="shop-section-en">{c.en}</span>
              <span className="shop-section-cnt num">{c.items.length}</span>
            </h2>
            <ul className="shop-grid">
              {c.items.map((p) => (
                <li key={p.id}>
                  <ProductCard p={p} category={c} />
                </li>
              ))}
            </ul>
          </div>
        ))}

        <div className="notice mt-24">
          <span className="i" aria-hidden="true">i</span>
          <span>
            구매는 각 온라인몰에서 진행되며, 상품을 누르면 새 창으로 열립니다. 가격·재고는 온라인몰 기준이며 변동될 수 있습니다.
          </span>
        </div>
      </section>
    </>
  );
}
